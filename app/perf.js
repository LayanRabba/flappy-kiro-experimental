(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyPerf = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL frame-time monitor. Pure: the caller passes frame times in, so Node tests are deterministic.
  const DEFAULT_CAPACITY = 6000; // frames kept (100 s at 60 fps)
  const DEFAULT_JANK_MS = 25; // a frame this long misses at least one 60 Hz refresh and a half

  // Nearest-rank percentile on an ascending array. p in [0, 100].
  function percentile(sorted, p) {
    if (sorted.length === 0) return 0;
    const rank = Math.ceil((p / 100) * sorted.length);
    return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))];
  }

  function stats(values, jankMs) {
    const n = values.length;
    if (n === 0) return { n: 0, avgMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0, maxMs: 0, jankFrames: 0 };
    const sorted = values.slice().sort((a, b) => a - b);
    let sum = 0;
    let jank = 0;
    for (let i = 0; i < n; i++) {
      sum += values[i];
      if (values[i] > jankMs) jank++;
    }
    return {
      n,
      avgMs: sum / n,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
      maxMs: sorted[n - 1],
      jankFrames: jank,
    };
  }

  function createPerfMonitor(opts) {
    const capacity = (opts && opts.capacity) || DEFAULT_CAPACITY;
    const jankMs = (opts && opts.jankMs) || DEFAULT_JANK_MS;
    const frames = []; // { ms, afterFlap }
    let writeIndex = 0;
    let flapPending = false;
    const audioCosts = {}; // kind -> number[]

    return {
      // The next recorded frame is tagged "after a flap": that is where a stall from the jump handler shows up.
      markFlap() { flapPending = true; },
      record(frameMs) {
        const entry = { ms: frameMs, afterFlap: flapPending };
        flapPending = false;
        if (frames.length < capacity) frames.push(entry);
        else { frames[writeIndex] = entry; writeIndex = (writeIndex + 1) % capacity; }
      },
      recordAudioCost(kind, ms) {
        if (!audioCosts[kind]) audioCosts[kind] = [];
        if (audioCosts[kind].length < capacity) audioCosts[kind].push(ms);
      },
      reset() { frames.length = 0; writeIndex = 0; flapPending = false; for (const k of Object.keys(audioCosts)) delete audioCosts[k]; },
      summary() {
        const all = frames.map((f) => f.ms);
        const flap = frames.filter((f) => f.afterFlap).map((f) => f.ms);
        const other = frames.filter((f) => !f.afterFlap).map((f) => f.ms);
        const overall = stats(all, jankMs);
        const audio = {};
        for (const kind of Object.keys(audioCosts)) {
          const s = stats(audioCosts[kind], jankMs);
          audio[kind] = { n: s.n, avgMs: s.avgMs, p95Ms: s.p95Ms, maxMs: s.maxMs };
        }
        return {
          frames: overall.n,
          fps: overall.avgMs > 0 ? 1000 / overall.avgMs : 0,
          jankThresholdMs: jankMs,
          overall,
          afterFlap: stats(flap, jankMs),
          otherFrames: stats(other, jankMs),
          audioCallCost: audio,
        };
      },
    };
  }
  return { createPerfMonitor, percentile, stats, DEFAULT_JANK_MS };
});
