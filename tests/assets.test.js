'use strict';
// Validates generated assets against their manifests: real files, correct headers, no clipping.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const audioDir = path.join(root, 'experiments', 'assets', 'audio');
const spriteDir = path.join(root, 'experiments', 'assets', 'sprites');
const audioManifest = JSON.parse(fs.readFileSync(path.join(audioDir, 'manifest.json'), 'utf8'));
const spriteManifest = JSON.parse(fs.readFileSync(path.join(spriteDir, 'manifest.json'), 'utf8'));
const asList = (m) => (Array.isArray(m) ? m : m.files || m.assets || Object.values(m));

function readWav(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('ascii', 0, 4), 'RIFF');
  assert.equal(b.toString('ascii', 8, 12), 'WAVE');
  const channels = b.readUInt16LE(22), rate = b.readUInt32LE(24), bits = b.readUInt16LE(34);
  const dataIdx = b.indexOf('data', 12, 'ascii');
  const size = b.readUInt32LE(dataIdx + 4);
  let peak = 0;
  for (let i = dataIdx + 8; i + 1 < dataIdx + 8 + size; i += 2) peak = Math.max(peak, Math.abs(b.readInt16LE(i)));
  return { channels, rate, bits, seconds: size / (channels * rate * (bits / 8)), peak: peak / 32768 };
}

test('every audio file in the manifest exists, is 16-bit PCM and does not clip', () => {
  const entries = asList(audioManifest);
  assert.ok(entries.length >= 13);
  for (const e of entries) {
    const w = readWav(path.join(audioDir, e.file));
    assert.equal(w.bits, 16, e.file);
    assert.equal(w.channels, 1, e.file);
    assert.ok(w.peak < 0.99, e.file + ' peak ' + w.peak);
    assert.ok(Math.abs(w.seconds - e.duration_s) < 0.05, e.file + ' duration');
  }
});
test('jump sounds are short enough to replay on every flap', () => {
  for (const e of asList(audioManifest).filter((x) => x.file.startsWith('jump_'))) assert.ok(e.duration_s <= 0.3, e.file);
});
test('music loops are 15-40 s long', () => {
  for (const e of asList(audioManifest).filter((x) => x.kind === 'music')) assert.ok(e.duration_s >= 15 && e.duration_s <= 40, e.file);
});
test('every sprite in the manifest is a PNG with the declared size', () => {
  const entries = asList(spriteManifest);
  assert.ok(entries.length >= 25);
  for (const e of entries) {
    const b = fs.readFileSync(path.join(spriteDir, e.file));
    assert.equal(b.readUInt32BE(0), 0x89504e47, e.file);
    assert.equal(b.readUInt32BE(16), e.width, e.file + ' width');
    assert.equal(b.readUInt32BE(20), e.height, e.file + ' height');
  }
});
test('ghost sprites are 48x48 so they draw at the game ghost size', () => {
  for (const e of asList(spriteManifest).filter((x) => /ghost_/.test(x.file))) assert.equal(e.width + 'x' + e.height, '48x48', e.file);
});
test('the copies the game loads match the generated originals byte for byte', () => {
  const same = (a, b) => assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), path.basename(a));
  for (const f of fs.readdirSync(path.join(root, 'app', 'assets', 'exp', 'audio'))) same(path.join(audioDir, f), path.join(root, 'app', 'assets', 'exp', 'audio', f));
  for (const f of fs.readdirSync(path.join(root, 'app', 'assets', 'exp', 'sprites'))) same(path.join(spriteDir, f), path.join(root, 'app', 'assets', 'exp', 'sprites', f));
});
