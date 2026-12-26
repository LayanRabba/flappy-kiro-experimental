'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../app/game.js'), 'utf8');

function harness(saved = null) {
  const listeners = {};
  const elements = {};
  for (const id of ['btn-start', 'btn-restart', 'start-screen', 'game-over', 'result-score', 'result-best']) elements[id] = { hidden: false, addEventListener(type, fn) { listeners[id + ':' + type] = fn; } };
  const storage = new Map(saved === null ? [] : [['fk.best.v1', String(saved)]]);
  const ctx = vm.createContext({
    window: { localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) } },
    document: { getElementById: id => elements[id], addEventListener: (type, fn) => { listeners['document:' + type] = fn; } },
    canvas: { addEventListener: (type, fn) => { listeners['canvas:' + type] = fn; } },
    performance: { now: () => 1000 }, IG: { INPUT_GRACE_MS: 200, shouldIgnoreInput: o => o.paused || o.nowMs < o.blockedUntil, isInteractiveTarget: t => !!t.interactive },
    pipes: [], ghost: {}, GHOST_START_X: 100, GHOST_START_Y: 200, particles: { clear() {} }, randomize() {},
    audio: { resume() {}, startMusic() {}, stopMusic() {}, playSfx() {} }, analytics: { startRound() {}, endRound() {} },
    leaderboard: { submit: () => 0 }, uiControls: null, playerName: '', themeName: '', MUSIC_NAME: '', emitCrashBurst() {}, submitRemoteScore() {},
    L: { nextState: () => 'gameover' }, flap() { ctx.flaps++; }, flaps: 0,
  });
  vm.runInContext("let state = 'ready', score = 0;\n" + source.slice(source.indexOf('  const BEST_KEY'), source.indexOf('  // Hitbox in world coordinates')) + source.slice(source.indexOf('  // ---- Round control ----'), source.indexOf('  // ---- Experimental effects state')), ctx);
  const run = code => vm.runInContext(code, ctx);
  return { run, listeners, elements, storage };
}
const key = target => ({ code: 'Space', target, preventDefault() {}, repeat: false });
const pointer = () => ({ pointerType: 'mouse', button: 0, preventDefault() {} });

test('start and restart reset score and never flap', () => {
  const h = harness();
  h.run('score = 7'); h.listeners['btn-start:click']();
  assert.equal(h.run('score'), 0); assert.equal(h.run('state'), 'playing'); assert.equal(h.run('flaps'), 0);
  h.run('score = 3; endRound()'); h.listeners['btn-restart:click']();
  assert.equal(h.run('score'), 0); assert.equal(h.run('state'), 'playing'); assert.equal(h.run('flaps'), 0);

});

test('best persists across rounds and reloads', () => {
  const h = harness(4); h.listeners['btn-start:click'](); h.run('score = 6; endRound()');
  assert.equal(h.storage.get('fk.best.v1'), '6');
  const reloaded = harness(h.storage.get('fk.best.v1'));
  reloaded.listeners['btn-start:click'](); reloaded.run('score = 2; endRound()');
  assert.equal(reloaded.run('best'), 6); assert.equal(reloaded.storage.get('fk.best.v1'), '6');
});

test('space and canvas flap only in active play and ignore controls and settings', () => {
  const h = harness(); const space = h.listeners['document:keydown']; const click = h.listeners['canvas:pointerdown'];
  click(pointer()); assert.equal(h.run('state'), 'ready');
  space(key({})); assert.equal(h.run('state'), 'playing'); assert.equal(h.run('flaps'), 0); space(key({})); click(pointer()); assert.equal(h.run('flaps'), 2);
  space(key({ interactive: true })); h.run('paused = true'); space(key({})); click(pointer());
  assert.equal(h.run('flaps'), 2);
  h.run('paused = false; score = 3; endRound()'); click(pointer());
  assert.equal(h.run('state'), 'gameover');
  space(key({})); assert.equal(h.run('state'), 'playing');
  assert.equal(h.run('score'), 0); assert.equal(h.run('flaps'), 2);
});
