'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, RATE_LIMIT } = require('../experiments/tools/mock-leaderboard-server.js');

async function withServer(fn) {
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try { await fn(base); } finally { await new Promise((r) => server.close(r)); }
}
const post = (base, body, headers) => fetch(base + '/scores', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: typeof body === 'string' ? body : JSON.stringify(body) });

test('accepts a valid score, ranks it, and lists it', () => withServer(async (base) => {
  const r = await post(base, { name: 'kiro', score: 12 });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).rank, 1);
  const list = await (await fetch(base + '/scores')).json();
  assert.deepEqual(list.scores.map((s) => [s.name, s.score]), [['KIR', 12]]);
}));
test('rejects forged or malformed input', () => withServer(async (base) => {
  assert.equal((await post(base, { name: 'x', score: -5 })).status, 400);
  assert.equal((await post(base, { name: 'x', score: 1e9 })).status, 400);
  assert.equal((await post(base, { name: 'x', score: '12' })).status, 400);
  assert.equal((await post(base, 'not json')).status, 400);
  assert.equal((await fetch(base + '/nope')).status, 404);
}));
test('only loopback origins get CORS headers', () => withServer(async (base) => {
  const ok = await fetch(base + '/health', { headers: { Origin: 'http://localhost:8083' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:8083');
  const bad = await fetch(base + '/health', { headers: { Origin: 'https://evil.example' } });
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
}));
test('oversized bodies are dropped', () => withServer(async (base) => {
  await assert.rejects(post(base, { name: 'x', score: 5, pad: 'y'.repeat(5000) }));
}));
test('rate limiting kicks in after the allowed number of posts', () => withServer(async (base) => {
  let last;
  for (let i = 0; i <= RATE_LIMIT; i++) last = await post(base, { name: 'x', score: 1 });
  assert.equal(last.status, 429);
}));
