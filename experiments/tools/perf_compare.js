// Playwright script (Playwright MCP browser_run_code_unsafe). Compares frame times around jumps for:
//   original      : published game (http://127.0.0.1:8081/app/, HTMLAudio, one jump.wav element)
//   exp-legacy    : experimental build with the original HTMLAudio approach   (?audio=legacy&jump=orig_jump)
//   exp-webaudio  : experimental build with predecoded Web Audio buffers      (?audio=webaudio&jump=orig_jump)
// All three use the same jump.wav and the same trusted keyboard presses every FLAP_INTERVAL_MS.
// Frame deltas come from one injected requestAnimationFrame sampler, so the measurement is identical for all.
async (page) => {
  const DURATION_MS = 20000, FLAP_INTERVAL_MS = 350;
  const conditions = [
    ['original', 'http://127.0.0.1:8081/app/index.html'],
    ['exp-legacy', 'http://127.0.0.1:8083/app/index.html?audio=legacy&jump=orig_jump'],
    ['exp-webaudio', 'http://127.0.0.1:8083/app/index.html?audio=webaudio&jump=orig_jump'],
  ];
  const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)]; };
  const stat = (a) => ({ n: a.length, avgMs: +(a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(2), p95Ms: +pct(a, 95).toFixed(2), p99Ms: +pct(a, 99).toFixed(2), maxMs: +Math.max(0, ...a).toFixed(2), jank25: a.filter((v) => v > 25).length });
  const out = [];
  for (const [name, url] of conditions) {
    await page.goto(url);
    await page.waitForTimeout(1500); // let assets finish decoding
    await page.evaluate(() => {
      window.__s = { other: [], flap: [], pending: false, last: null };
      const loop = (t) => {
        const s = window.__s;
        if (s.last !== null) { (s.pending ? s.flap : s.other).push(t - s.last); s.pending = false; }
        s.last = t;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) window.__s.pending = true; }, true);
    });
    const end = Date.now() + DURATION_MS;
    let presses = 0;
    while (Date.now() < end) { await page.keyboard.press('Space'); presses++; await page.waitForTimeout(FLAP_INTERVAL_MS); }
    const raw = await page.evaluate(() => ({ other: window.__s.other, flap: window.__s.flap, own: window.__fk ? window.__fk.perf.summary().audioCallCost : null }));
    const all = raw.other.concat(raw.flap);
    out.push({ name, presses, durationMs: DURATION_MS, fps: +(1000 / (all.reduce((x, y) => x + y, 0) / all.length)).toFixed(1), allFrames: stat(all), afterFlapFrames: stat(raw.flap), otherFrames: stat(raw.other), audioCallCost: raw.own });
  }
  return out;
}
