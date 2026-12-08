'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../app/input-guard.js');

test('controls are interactive targets, the canvas is not', () => {
  for (const tag of ['BUTTON', 'select', 'INPUT', 'a', 'TEXTAREA']) assert.equal(G.isInteractiveTarget({ tagName: tag }), true, tag);
  assert.equal(G.isInteractiveTarget({ tagName: 'CANVAS' }), false);
  assert.equal(G.isInteractiveTarget({ tagName: 'BODY' }), false);
  assert.equal(G.isInteractiveTarget(null), false);
});
test('anything inside a dialog or the toolbar counts as a menu target', () => {
  const inside = { tagName: 'DIV', closest: (sel) => (/dialog/.test(sel) ? {} : null) };
  assert.equal(G.isInteractiveTarget(inside), true);
  assert.equal(G.isInteractiveTarget({ tagName: 'DIV', closest: () => null }), false);
  assert.equal(G.isInteractiveTarget({ tagName: 'DIV', isContentEditable: true }), true);
});
test('input is ignored while paused and during the grace period', () => {
  assert.equal(G.shouldIgnoreInput({ paused: true, nowMs: 1000, blockedUntil: 0 }), true);
  assert.equal(G.shouldIgnoreInput({ paused: false, nowMs: 1000, blockedUntil: 1200 }), true);
  assert.equal(G.shouldIgnoreInput({ paused: false, nowMs: 1200, blockedUntil: 1200 }), false);
  assert.equal(G.shouldIgnoreInput({ paused: false, nowMs: 5, blockedUntil: 0 }), false);
});
test('the grace period is short enough to feel instant, long enough to cover a key release', () => {
  assert.ok(G.INPUT_GRACE_MS >= 100 && G.INPUT_GRACE_MS <= 400);
});
test('modal controller opens, switches and closes with the right hooks', () => {
  const log = [];
  const m = G.createModalController({ onOpen: (n) => log.push('open:' + n), onChange: (n) => log.push('change:' + n), onClose: () => log.push('close') });
  m.open('settings');
  m.open('settings'); // no duplicate hook
  m.open('leaderboard');
  assert.equal(m.current(), 'leaderboard');
  assert.equal(m.close(), true);
  assert.equal(m.close(), false);
  assert.deepEqual(log, ['open:settings', 'change:leaderboard', 'close']);
});
test('Escape closes an open dialog, and opens settings when none is open', () => {
  const m = G.createModalController({});
  assert.equal(m.handleEscape(), 'opened');
  assert.equal(m.current(), 'settings');
  assert.equal(m.handleEscape(), 'closed');
  assert.equal(m.isOpen(), false);
});
