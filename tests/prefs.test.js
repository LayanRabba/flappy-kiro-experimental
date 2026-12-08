'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/prefs.js');

const ALLOWED = { theme: ['midnight', 'sunset'], skin: ['original', 'shy'], jump: ['jump_a_blip', 'orig_jump'] };
function memoryStorage(initial) {
  const m = new Map(initial ? [[P.STORAGE_KEY, initial]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), raw: () => m.get(P.STORAGE_KEY) };
}

test('defaults apply when nothing is saved', () => {
  assert.deepEqual(P.createPrefs(memoryStorage(), ALLOWED).get(), P.DEFAULTS);
});
test('valid values are saved and survive a reload', () => {
  const st = memoryStorage();
  const p = P.createPrefs(st, ALLOWED);
  assert.equal(p.set('theme', 'sunset'), true);
  assert.equal(p.set('skin', 'shy'), true);
  assert.equal(p.set('showPerf', true), true);
  assert.equal(p.set('audioMode', 'legacy'), true);
  assert.equal(p.set('name', 'zed!'), true);
  const again = P.createPrefs(st, ALLOWED).get();
  assert.deepEqual(again, { theme: 'sunset', skin: 'shy', jump: 'jump_a_blip', name: 'ZED', showPerf: true, audioMode: 'legacy' });
});
test('invalid values and unknown keys are refused and change nothing', () => {
  const st = memoryStorage();
  const p = P.createPrefs(st, ALLOWED);
  assert.equal(p.set('theme', 'neon-pink'), false);
  assert.equal(p.set('showPerf', 'yes'), false);
  assert.equal(p.set('audioMode', 'quantum'), false);
  assert.equal(p.set('name', 42), false);
  assert.equal(p.set('__proto__', 'x'), false);
  assert.equal(p.set('constructor', 'x'), false);
  assert.deepEqual(p.get(), P.DEFAULTS);
  assert.equal(st.raw(), undefined);
});
test('tampered storage is validated field by field', () => {
  const st = memoryStorage(JSON.stringify({ theme: 'sunset', skin: '<img onerror=x>', jump: 5, name: '<script>', showPerf: 'true', audioMode: 'legacy', extra: 1 }));
  const v = P.createPrefs(st, ALLOWED).get();
  assert.equal(v.theme, 'sunset');
  assert.equal(v.skin, 'original');
  assert.equal(v.jump, 'jump_a_blip');
  assert.equal(v.name, 'SCR');
  assert.equal(v.showPerf, false);
  assert.equal(v.audioMode, 'legacy');
  assert.equal('extra' in v, false);
});
test('corrupt JSON and blocked storage fall back to defaults', () => {
  assert.deepEqual(P.createPrefs(memoryStorage('{nope'), ALLOWED).get(), P.DEFAULTS);
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const p = P.createPrefs(blocked, ALLOWED);
  assert.equal(p.set('theme', 'sunset'), true); // still works in memory
  assert.equal(p.get().theme, 'sunset');
});
test('get() returns a copy', () => {
  const p = P.createPrefs(memoryStorage(), ALLOWED);
  p.get().theme = 'hacked';
  assert.equal(p.get().theme, 'midnight');
});
