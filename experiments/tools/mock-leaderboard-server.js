#!/usr/bin/env node
'use strict';
// EXPERIMENTAL local mock leaderboard backend. In-memory only, bound to 127.0.0.1, no dependencies.
//   node experiments/tools/mock-leaderboard-server.js [port]     (default 8082)
// Endpoints: GET /scores -> top 10, POST /scores {name, score} -> {rank}, GET /health.
// It re-validates everything the client sends: a real backend must never trust the browser.
const http = require('node:http');
const { sanitizeName, isValidScore, MAX_ENTRIES } = require('../../app/leaderboard.js');

const MAX_BODY_BYTES = 1024;
const RATE_LIMIT = 30; // POSTs per minute per remote address
const ALLOWED_ORIGIN_PATTERN = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;

function createServer(options) {
  const now = (options && options.now) || (() => Date.now());
  const scores = [];
  const hits = new Map(); // address -> timestamps of POSTs in the last minute

  function send(res, status, body, origin) {
    const headers = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' };
    if (origin && ALLOWED_ORIGIN_PATTERN.test(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Headers'] = 'Content-Type';
      headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    }
    res.writeHead(status, headers);
    res.end(JSON.stringify(body));
  }
  function limited(address) {
    const t = now();
    const recent = (hits.get(address) || []).filter((x) => t - x < 60000);
    recent.push(t);
    hits.set(address, recent);
    return recent.length > RATE_LIMIT;
  }

  return http.createServer((req, res) => {
    const origin = req.headers.origin;
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'OPTIONS') return send(res, 204, {}, origin);
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true }, origin);
    if (req.method === 'GET' && url.pathname === '/scores') return send(res, 200, { scores: scores.slice(0, MAX_ENTRIES) }, origin);
    if (req.method === 'POST' && url.pathname === '/scores') {
      if (limited(req.socket.remoteAddress)) return send(res, 429, { error: 'rate limited' }, origin);
      let size = 0;
      const chunks = [];
      let tooBig = false;
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY_BYTES) { tooBig = true; req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', () => {
        if (tooBig) return;
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { return send(res, 400, { error: 'invalid json' }, origin); }
        if (!body || !isValidScore(body.score)) return send(res, 400, { error: 'invalid score' }, origin);
        const entry = { name: sanitizeName(body.name), score: body.score, at: now() };
        scores.push(entry);
        scores.sort((a, b) => b.score - a.score || a.at - b.at);
        const rank = scores.indexOf(entry) + 1;
        if (scores.length > MAX_ENTRIES) scores.length = MAX_ENTRIES;
        return send(res, 201, { rank: rank <= MAX_ENTRIES ? rank : 0 }, origin);
      });
      return undefined;
    }
    return send(res, 404, { error: 'not found' }, origin);
  });
}

module.exports = { createServer, RATE_LIMIT, MAX_BODY_BYTES };

if (require.main === module) {
  const port = Number(process.argv[2]) || 8082;
  createServer().listen(port, '127.0.0.1', () => console.log('mock leaderboard on http://127.0.0.1:' + port));
}
