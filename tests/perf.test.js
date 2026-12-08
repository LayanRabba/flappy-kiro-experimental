'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createPerfMonitor, percentile, stats } = require('../app/perf.js');

test('percentile uses nearest rank', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(percentile(v, 50), 5);
  assert.equal(percentile(v, 95), 10);
  assert.equal(percentile([], 95), 0);
});
test('stats count jank frames above the threshold only', () => {
  const s = stats([16, 16, 17, 40, 26], 25);
  assert.equal(s.n, 5);
  assert.equal(s.jankFrames, 2);
  assert.equal(s.maxMs, 40);
});
test('frames after a flap are tagged and summarised separately', () => {
  const m = createPerfMonitor();
  m.record(16);
  m.markFlap();
  m.record(30);
  m.record(16);
  const s = m.summary();
  assert.equal(s.frames, 3);
  assert.equal(s.afterFlap.n, 1);
  assert.equal(s.afterFlap.maxMs, 30);
  assert.equal(s.otherFrames.n, 2);
});
test('the ring buffer keeps only the newest frames', () => {
  const m = createPerfMonitor({ capacity: 3 });
  for (const v of [100, 1, 2, 3]) m.record(v);
  const s = m.summary();
  assert.equal(s.frames, 3);
  assert.equal(s.overall.maxMs, 3);
});
test('audio call cost is tracked per back end', () => {
  const m = createPerfMonitor();
  m.recordAudioCost('webaudio', 0.1);
  m.recordAudioCost('webaudio', 0.3);
  m.recordAudioCost('legacy', 2);
  const a = m.summary().audioCallCost;
  assert.equal(a.webaudio.n, 2);
  assert.equal(a.legacy.maxMs, 2);
});
