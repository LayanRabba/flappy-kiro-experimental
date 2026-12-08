'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAnalytics, STORAGE_KEY } = require('../app/analytics.js');

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), raw: m };
}
function clock() { let t = 1000; return { now: () => t, advance: (ms) => { t += ms; } }; }

test('records jumps, score and duration for a round', () => {
  const c = clock();
  const a = createAnalytics(memoryStorage(), { now: c.now });
  a.startSession();
  a.startRound('sunset');
  a.recordJump(); a.recordJump(); a.recordJump();
  c.advance(4000);
  const r = a.endRound(7);
  assert.deepEqual(r, { score: 7, jumps: 3, durationMs: 4000, theme: 'sunset' });
});
test('summary computes averages, best and jumps per second', () => {
  const c = clock();
  const a = createAnalytics(memoryStorage(), { now: c.now });
  a.startSession();
  for (const [score, jumps, ms] of [[2, 4, 2000], [10, 20, 8000]]) {
    a.startRound('midnight');
    for (let i = 0; i < jumps; i++) a.recordJump();
    c.advance(ms);
    a.endRound(score);
  }
  const s = a.summary();
  assert.equal(s.rounds, 2);
  assert.equal(s.bestScore, 10);
  assert.equal(s.avgScore, 6);
  assert.equal(s.totalJumps, 24);
  assert.equal(s.jumpsPerSecond, 2.4);
  assert.equal(s.avgRoundSeconds, 5);
});
test('data persists through storage and survives a corrupt value', () => {
  const st = memoryStorage();
  const a = createAnalytics(st);
  a.startSession(); a.startRound('retro'); a.endRound(3);
  assert.equal(createAnalytics(st).summary().rounds, 1);
  st.setItem(STORAGE_KEY, '{not json');
  assert.equal(createAnalytics(st).summary().rounds, 0);
});
test('privacy: stored data holds only ids, numbers and theme names', () => {
  const st = memoryStorage();
  const a = createAnalytics(st, { random: () => 0.5 });
  a.startSession(); a.startRound('retro'); a.recordJump(); a.endRound(1);
  const raw = st.getItem(STORAGE_KEY);
  const parsed = JSON.parse(raw);
  assert.match(parsed.sessions[0].id, /^[0-9a-f]{8}$/);
  const keys = new Set();
  (function walk(o) { for (const k of Object.keys(o)) { if (!Array.isArray(o)) keys.add(k); if (o[k] && typeof o[k] === 'object') walk(o[k]); } })(parsed);
  assert.deepEqual([...keys].sort(), ['durationMs', 'id', 'jumps', 'rounds', 'score', 'sessions', 'startedAt', 'theme', 'version'].sort());
});
test('clear deletes everything', () => {
  const st = memoryStorage();
  const a = createAnalytics(st);
  a.startSession(); a.startRound('x'); a.endRound(5);
  a.clear();
  assert.equal(a.summary().rounds, 0);
  assert.equal(createAnalytics(st).summary().sessions, 0);
});
test('the analytics module never references the network', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app', 'analytics.js'), 'utf8');
  assert.doesNotMatch(src, /fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|navigator\./);
});
