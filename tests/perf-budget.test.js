'use strict';
// Automated performance checks. Two kinds:
//  1. Static rules about the game loop, checked on every run.
//  2. Budgets applied to the measured results in experiments/reports/perf_results.json
//     (regenerate with experiments/tools/perf_compare.js when the render path changes).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const game = fs.readFileSync(path.join(root, 'app', 'game.js'), 'utf8');
const results = JSON.parse(fs.readFileSync(path.join(root, 'experiments', 'reports', 'perf_results.json'), 'utf8'));

const FRAME_BUDGET_MS = 20; // average frame time must stay under this (50 fps floor)
const MAX_JANK_FRAMES = 0; // frames over 25 ms in a 20 s run
const MAX_AUDIO_CALL_MS = 2; // one play call must cost far less than a 16.7 ms frame

test('game.js uses exactly one requestAnimationFrame loop and no timers', () => {
  // One loop function: every requestAnimationFrame call re-arms or starts frame(). Three sites: the paused branch,
  // the normal re-arm and the first call.
  assert.equal((game.match(/requestAnimationFrame\(/g) || []).length, 3);
  assert.equal((game.match(/requestAnimationFrame\(frame\)/g) || []).length, 3);
  assert.doesNotMatch(game, /setInterval|setTimeout/);
});
test('no Image or Audio objects are created inside the frame functions', () => {
  const frameBody = game.slice(game.indexOf('function frame('), game.indexOf('// ---- Experimental UI wiring'));
  assert.doesNotMatch(frameBody, /new Image|new Audio/);
});
test('measured runs have enough frames to mean something', () => {
  for (const r of results.results) assert.ok(r.allFrames.n > 1000, r.name);
});
test('average frame time is within budget in every condition', () => {
  for (const r of results.results) assert.ok(r.allFrames.avgMs <= FRAME_BUDGET_MS, r.name + ' ' + r.allFrames.avgMs);
});
test('no jank frames after a jump in any condition', () => {
  for (const r of results.results) assert.ok(r.afterFlapFrames.jank25 <= MAX_JANK_FRAMES, r.name);
});
test('audio play calls stay under the per-call budget', () => {
  for (const r of results.results) {
    if (!r.audioCallCost) continue;
    for (const kind of Object.keys(r.audioCallCost)) assert.ok(r.audioCallCost[kind].maxMs <= MAX_AUDIO_CALL_MS, kind);
  }
});
test('web audio costs no more per call than the legacy approach', () => {
  const legacy = results.results.find((r) => r.name === 'exp-legacy').audioCallCost.legacy.avgMs;
  const web = results.results.find((r) => r.name === 'exp-webaudio').audioCallCost.webaudio.avgMs;
  assert.ok(web <= legacy, 'webaudio ' + web + ' vs legacy ' + legacy);
});
