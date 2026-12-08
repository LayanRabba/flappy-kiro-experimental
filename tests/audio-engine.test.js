'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const A = require('../app/audio-engine.js');

function fakeEnv(extra) {
  const log = { starts: 0, loops: [], gains: [], resumed: 0 };
  class FakeContext {
    constructor() { this.state = 'suspended'; this.destination = {}; }
    createGain() { const g = { gain: { value: 1 }, connect() {} }; log.gains.push(g); return g; }
    createBufferSource() { const s = { connect() {}, start() { log.starts++; log.loops.push(s.loop); }, stop() {} }; return s; }
    decodeAudioData(data) { return Promise.resolve({ duration: data.byteLength }); }
    resume() { log.resumed++; this.state = 'running'; return Promise.resolve(); }
    suspend() { log.suspended = (log.suspended || 0) + 1; this.state = 'suspended'; return Promise.resolve(); }
  }
  const env = Object.assign({ AudioContextCtor: FakeContext, fetchFn: () => Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }), now: (() => { let t = 0; return () => (t += 0.5); })() }, extra);
  return { env, log };
}

test('volume helpers clamp and mute', () => {
  assert.equal(A.clampVolume(5), 1);
  assert.equal(A.clampVolume(-1), 0);
  assert.equal(A.clampVolume('abc'), 0);
  assert.equal(A.effectiveVolume(0.8, true), 0);
  assert.equal(A.effectiveVolume(0.8, false), 0.8);
});
test('webaudio: every file is decoded once up front and each play starts a source', async () => {
  const { env, log } = fakeEnv();
  const e = A.createAudioEngine(env);
  await e.load({ a: 'a.wav', b: 'b.wav' });
  assert.equal(e.loadedCount(), 2);
  assert.equal(e.playSfx('a'), true);
  assert.equal(e.playSfx('a'), true);
  assert.equal(log.starts, 2);
  assert.equal(e.playSfx('missing'), false);
});
test('muted or zero-volume sfx never start a source', async () => {
  const { env, log } = fakeEnv();
  const e = A.createAudioEngine(env);
  await e.load({ a: 'a.wav' });
  e.setSfxMuted(true);
  assert.equal(e.playSfx('a'), false);
  e.setSfxMuted(false); e.setSfxVolume(0);
  assert.equal(e.playSfx('a'), false);
  assert.equal(log.starts, 0);
});
test('music loops, starts once, and stops', async () => {
  const { env, log } = fakeEnv();
  const e = A.createAudioEngine(env);
  await e.load({ m: 'm.wav' });
  e.startMusic('m'); e.startMusic('m');
  assert.equal(log.starts, 1);
  assert.deepEqual(log.loops, [true]);
  assert.equal(e.isMusicPlaying(), true);
  e.stopMusic();
  assert.equal(e.isMusicPlaying(), false);
});
test('a failed fetch only silences that sound', async () => {
  const { env } = fakeEnv({ fetchFn: (u) => (u === 'bad.wav' ? Promise.reject(new Error('x')) : Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) })) });
  const e = A.createAudioEngine(env);
  await e.load({ ok: 'ok.wav', bad: 'bad.wav' });
  assert.equal(e.loadedCount(), 1);
});
test('resume() wakes a suspended context', async () => {
  const { env, log } = fakeEnv();
  const e = A.createAudioEngine(env);
  await e.load({});
  e.resume();
  assert.equal(log.resumed, 1);
});
test('legacy mode replays by resetting currentTime and swallows play() rejections', async () => {
  const played = [];
  class FakeAudio { constructor(src) { this.src = src; this.currentTime = 5; } play() { played.push(this.currentTime); return Promise.reject(new Error('blocked')); } pause() {} }
  const e = A.createAudioEngine({ mode: 'legacy', AudioCtor: FakeAudio, now: () => 0 });
  await e.load({ j: 'j.wav' });
  assert.equal(e.playSfx('j'), true);
  assert.deepEqual(played, [0]);
});
test('settings persist through storage', () => {
  const m = new Map();
  const storage = { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
  const { env } = fakeEnv({ storage });
  A.createAudioEngine(env).setMusicVolume(0.1);
  assert.equal(A.createAudioEngine(env).settings.musicVolume, 0.1);
});
test('perf receives the cost of each play call, labelled by back end', async () => {
  const costs = [];
  const { env } = fakeEnv({ perf: { recordAudioCost: (k, ms) => costs.push([k, ms]) } });
  const e = A.createAudioEngine(env);
  await e.load({ a: 'a.wav' });
  e.playSfx('a');
  assert.equal(costs.length, 1);
  assert.equal(costs[0][0], 'webaudio');
});

test('pausing suspends a running context and resumes only what it suspended', async () => {
  const { env, log } = fakeEnv();
  const e = A.createAudioEngine(env);
  await e.load({});
  e.resume(); // user gesture: context running, resumed once
  e.setPaused(true);
  assert.equal(log.suspended, 1);
  e.setPaused(false);
  assert.equal(log.resumed, 2);
});
test('closing a menu never starts a context that was still waiting for the first gesture', async () => {
  const { env, log } = fakeEnv();
  const e = A.createAudioEngine(env);
  await e.load({});
  e.setPaused(true); // context is still suspended: nothing to pause
  e.setPaused(false);
  assert.equal(log.suspended || 0, 0);
  assert.equal(log.resumed, 0);
});
test('legacy mode pauses and resumes the music element', async () => {
  const calls = [];
  class FakeAudio { constructor() { this.currentTime = 0; } play() { calls.push('play'); return Promise.resolve(); } pause() { calls.push('pause'); } }
  const e = A.createAudioEngine({ mode: 'legacy', AudioCtor: FakeAudio, now: () => 0 });
  await e.load({ m: 'm.wav' });
  e.startMusic('m');
  e.setPaused(true);
  e.setPaused(false);
  assert.deepEqual(calls, ['play', 'pause', 'play']);
});
