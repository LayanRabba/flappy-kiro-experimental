'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const LB = require('../app/leaderboard.js');

function memoryStorage() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; }

test('names are reduced to three upper-case alphanumerics', () => {
  assert.equal(LB.sanitizeName('kiro'), 'KIR');
  assert.equal(LB.sanitizeName('<b>x</b>'), 'BXB');
  assert.equal(LB.sanitizeName('  '), 'AAA');
  assert.equal(LB.sanitizeName(null), 'AAA');
});
test('only positive integer scores up to the cap are valid', () => {
  for (const bad of [0, -1, 1.5, NaN, '5', null, LB.MAX_SCORE + 1]) assert.equal(LB.isValidScore(bad), false);
  assert.equal(LB.isValidScore(1), true);
});
test('submit ranks by score, ties keep the earlier entry first', () => {
  let t = 0;
  const b = LB.createLeaderboard(memoryStorage(), { now: () => ++t });
  assert.equal(b.submit('aaa', 5), 1);
  assert.equal(b.submit('bbb', 9), 1);
  assert.equal(b.submit('ccc', 5), 3);
  assert.deepEqual(b.top().map((e) => e.name), ['BBB', 'AAA', 'CCC']);
});
test('the table is capped and rejects scores that do not make it', () => {
  let t = 0;
  const b = LB.createLeaderboard(memoryStorage(), { now: () => ++t });
  for (let i = 1; i <= LB.MAX_ENTRIES; i++) b.submit('p', 10 + i);
  assert.equal(b.submit('low', 1), 0);
  assert.equal(b.top().length, LB.MAX_ENTRIES);
  assert.equal(b.submit('top', 99), 1);
});
test('invalid scores are refused', () => {
  const b = LB.createLeaderboard(memoryStorage());
  assert.equal(b.submit('x', 0), 0);
  assert.equal(b.submit('x', 3.2), 0);
  assert.equal(b.top().length, 0);
});
test('entries persist, and tampered storage is cleaned on load', () => {
  const st = memoryStorage();
  LB.createLeaderboard(st).submit('abc', 4);
  assert.equal(LB.createLeaderboard(st).top()[0].score, 4);
  st.setItem(LB.createLeaderboard ? 'fk.leaderboard.v1' : '', JSON.stringify([{ name: '<script>', score: 3 }, { name: 'ok', score: -5 }, null]));
  const top = LB.createLeaderboard(st).top();
  assert.equal(top.length, 1);
  assert.equal(top[0].name, 'SCR');
});
test('remote submission only accepts loopback hosts', () => {
  assert.equal(LB.isLoopbackUrl('http://127.0.0.1:8082'), true);
  assert.equal(LB.isLoopbackUrl('http://localhost:8082'), true);
  assert.equal(LB.isLoopbackUrl('https://example.com'), false);
  assert.equal(LB.isLoopbackUrl('http://127.0.0.1.evil.com'), false);
  assert.equal(LB.isLoopbackUrl('javascript:alert(1)'), false);
  return LB.submitRemote(() => assert.fail('must not fetch'), 'https://example.com', 'AAA', 5).then(() => assert.fail('should reject'), (e) => assert.match(e.message, /localhost/));
});
