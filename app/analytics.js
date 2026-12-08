(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyAnalytics = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL local-only analytics. Nothing here touches the network. Data stays in the storage object
  // the caller passes in (localStorage in the browser). No names, IPs, user agents or fingerprints are stored;
  // a session id is 8 random hex characters that identify nothing.
  const STORAGE_KEY = 'fk.analytics.v1';
  const MAX_SESSIONS = 50;
  const MAX_ROUNDS_PER_SESSION = 200;
  const SCORE_BUCKETS = [0, 1, 5, 10, 20, 50]; // lower bounds; the last bucket is open-ended

  function randomId(random) {
    let id = '';
    for (let i = 0; i < 8; i++) id += Math.floor(random() * 16).toString(16);
    return id;
  }

  function bucketLabel(i) {
    const lo = SCORE_BUCKETS[i];
    if (i === SCORE_BUCKETS.length - 1) return lo + '+';
    const hi = SCORE_BUCKETS[i + 1] - 1;
    return lo === hi ? String(lo) : lo + '-' + hi;
  }

  function createAnalytics(storage, env) {
    const now = (env && env.now) || (() => Date.now());
    const random = (env && env.random) || Math.random;
    let data = load();
    let session = null;
    let round = null;

    function load() {
      try {
        const raw = storage && storage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.sessions)) return parsed;
      } catch (e) { /* corrupt or blocked storage: start empty */ }
      return { version: 1, sessions: [] };
    }
    function save() {
      try { if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* quota or blocked */ }
    }

    return {
      startSession() {
        session = { id: randomId(random), startedAt: now(), rounds: [] };
        data.sessions.push(session);
        if (data.sessions.length > MAX_SESSIONS) data.sessions.shift();
        save();
        return session.id;
      },
      startRound(theme) {
        if (!session) this.startSession();
        round = { startedAt: now(), jumps: 0, theme: String(theme || '') };
      },
      recordJump() { if (round) round.jumps++; },
      endRound(score) {
        if (!round || !session) return null;
        const finished = { score: Math.max(0, Math.floor(score)), jumps: round.jumps, durationMs: Math.max(0, now() - round.startedAt), theme: round.theme };
        round = null;
        session.rounds.push(finished);
        if (session.rounds.length > MAX_ROUNDS_PER_SESSION) session.rounds.shift();
        save();
        return finished;
      },
      summary() {
        let rounds = 0, jumps = 0, scoreSum = 0, best = 0, playMs = 0;
        const buckets = SCORE_BUCKETS.map((_, i) => ({ label: bucketLabel(i), count: 0 }));
        const recent = [];
        for (const s of data.sessions) {
          for (const r of s.rounds) {
            rounds++; jumps += r.jumps; scoreSum += r.score; playMs += r.durationMs;
            if (r.score > best) best = r.score;
            let b = 0;
            for (let i = 0; i < SCORE_BUCKETS.length; i++) if (r.score >= SCORE_BUCKETS[i]) b = i;
            buckets[b].count++;
            recent.push(r);
          }
        }
        return {
          sessions: data.sessions.length,
          rounds,
          totalJumps: jumps,
          bestScore: best,
          avgScore: rounds ? scoreSum / rounds : 0,
          avgRoundSeconds: rounds ? playMs / rounds / 1000 : 0,
          totalPlaySeconds: playMs / 1000,
          jumpsPerSecond: playMs > 0 ? jumps / (playMs / 1000) : 0,
          scoreBuckets: buckets,
          recentRounds: recent.slice(-20),
        };
      },
      exportJson() { return JSON.stringify(data, null, 2); },
      clear() { data = { version: 1, sessions: [] }; session = null; round = null; save(); },
    };
  }
  return { createAnalytics, STORAGE_KEY, SCORE_BUCKETS };
});
