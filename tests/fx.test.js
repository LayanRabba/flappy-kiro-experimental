'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const FX = require('../app/fx.js');

const OPTS = { angleMin: 0, angleMax: Math.PI, speedMin: 10, speedMax: 20, life: 1, size: 2, color: '#fff' };

test('emit never exceeds pool capacity and reports how many it spawned', () => {
  const pool = FX.createParticles(5);
  assert.equal(pool.emit(0, 0, 3, OPTS, () => 0.5), 3);
  assert.equal(pool.emit(0, 0, 10, OPTS, () => 0.5), 2);
  assert.equal(pool.activeCount(), 5);
});
test('particles die after their life and slots are reused without growing the pool', () => {
  const pool = FX.createParticles(4);
  pool.emit(0, 0, 4, OPTS, () => 1);
  for (let i = 0; i < 20; i++) pool.update(0.1);
  assert.equal(pool.activeCount(), 0);
  assert.equal(pool.items.length, 4);
  assert.equal(pool.emit(0, 0, 4, OPTS, () => 0.5), 4);
});
test('gravity pulls particles down', () => {
  const pool = FX.createParticles(1);
  pool.emit(0, 0, 1, { ...OPTS, speedMin: 0, speedMax: 0 }, () => 0.5);
  pool.update(0.1);
  assert.ok(pool.items[0].vy > 0);
});
test('star alpha stays between 0.2 and 1', () => {
  const stars = FX.createStars(50, 480, 560, (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })());
  for (const star of stars) for (let t = 0; t < 10; t += 0.37) {
    const a = FX.starAlpha(star, t);
    assert.ok(a >= 0.2 - 1e-9 && a <= 1 + 1e-9);
  }
});
test('scrolling stars wrap around instead of leaving the screen', () => {
  const stars = [{ x: 0, y: 0, size: 2, phase: 0, speed: 1 }];
  FX.scrollStars(stars, 10, 480);
  assert.ok(stars[0].x > 400);
});
test('ghost tilt is clamped and score pop returns to 1', () => {
  assert.equal(FX.ghostTilt(-5000), FX.TILT_UP);
  assert.equal(FX.ghostTilt(5000), FX.TILT_DOWN);
  assert.equal(FX.ghostTilt(0), 0);
  assert.equal(FX.scorePopScale(0, 0.25), 1);
  assert.ok(Math.abs(FX.scorePopScale(0.125, 0.25) - (1 + FX.POP_AMOUNT)) < 1e-9);
  assert.equal(FX.scorePopScale(0.3, 0.25), 1);
});
