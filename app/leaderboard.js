(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyLeaderboard = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL local leaderboard. Arcade-style 3-character initials, no accounts, no personal data.
  const STORAGE_KEY = 'fk.leaderboard.v1';
  const MAX_ENTRIES = 10;
  const NAME_LENGTH = 3;
  const DEFAULT_NAME = 'AAA';
  const MAX_SCORE = 100000; // sanity cap: rejects obviously forged values from a client or request body

  // Keeps only A-Z and 0-9 so a name can never carry markup or control characters.
  function sanitizeName(raw) {
    const cleaned = String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, NAME_LENGTH);
    return cleaned || DEFAULT_NAME;
  }
  function isValidScore(score) {
    return Number.isInteger(score) && score > 0 && score <= MAX_SCORE;
  }
  // Higher score first; on a tie the earlier entry keeps the higher rank.
  function compareEntries(a, b) {
    return b.score - a.score || a.at - b.at;
  }

  function createLeaderboard(storage, env) {
    const now = (env && env.now) || (() => Date.now());
    let entries = load();

    function load() {
      try {
        const raw = storage && storage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          return parsed
            .filter((e) => e && isValidScore(e.score))
            .map((e) => ({ name: sanitizeName(e.name), score: e.score, at: Number(e.at) || 0 }))
            .sort(compareEntries).slice(0, MAX_ENTRIES);
        }
      } catch (e) { /* corrupt or blocked storage */ }
      return [];
    }
    function save() {
      try { if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(entries)); } catch (e) { /* ignore */ }
    }

    return {
      // Returns the 1-based rank, or 0 when the score is invalid or did not make the table.
      submit(name, score) {
        if (!isValidScore(score)) return 0;
        const entry = { name: sanitizeName(name), score, at: now() };
        entries.push(entry);
        entries.sort(compareEntries);
        const rank = entries.indexOf(entry) + 1;
        entries = entries.slice(0, MAX_ENTRIES);
        save();
        return rank <= MAX_ENTRIES ? rank : 0;
      },
      top(n) { return entries.slice(0, n || MAX_ENTRIES).map((e) => ({ name: e.name, score: e.score, at: e.at })); },
      clear() { entries = []; save(); },
    };
  }

  // Only loopback hosts are accepted, so a typo in ?lb= can never send scores to a third party.
  function isLoopbackUrl(url) {
    try {
      const u = new URL(url);
      return (u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === '127.0.0.1' || u.hostname === 'localhost');
    } catch (e) { return false; }
  }
  // Posts one score to the mock backend (tools/mock-leaderboard-server.js). Sends initials and score only.
  function submitRemote(fetchFn, baseUrl, name, score) {
    if (!isLoopbackUrl(baseUrl)) return Promise.reject(new Error('backend must be on localhost'));
    return fetchFn(baseUrl.replace(/\/$/, '') + '/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: sanitizeName(name), score }),
    }).then((r) => r.json());
  }
  return { createLeaderboard, sanitizeName, isValidScore, isLoopbackUrl, submitRemote, MAX_ENTRIES, MAX_SCORE, NAME_LENGTH };
});
