// Playwright end-to-end checks (Playwright MCP browser_run_code_unsafe). Needs:
//   python3 -m http.server 8083 --bind 127.0.0.1   (repo root)   and   node experiments/tools/mock-leaderboard-server.js 8082
async (page) => {
  const OUT = '/kiro-express/.playwright-mcp/exp/';
  const checks = [];
  const problems = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('console ' + m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => problems.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) problems.push('http ' + r.status() + ': ' + r.url()); });
  const st = () => page.evaluate(() => window.__fk.getState());
  const waitState = (s, t) => page.waitForFunction((x) => window.__fk.getState() === x, s, { timeout: t || 15000 });
  const bot = () => page.evaluate(() => {
    clearInterval(window.__bot);
    window.__bot = setInterval(() => {
      const s = window.__fk.snapshot();
      if (s.state !== 'playing') return;
      const g = s.ghost;
      const next = s.pipes.find((p) => p.x + s.pipeWidth > g.x);
      const target = next ? next.gapY + next.gapH * 0.55 : 300;
      if (g.y + g.h / 2 > target && g.vy > -100) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    }, 16);
  });

  await page.goto('http://127.0.0.1:8083/app/index.html?lb=http://127.0.0.1:8082');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__fk && window.__fk.audio.loadedCount() > 5);

  check('starts in ready state', (await st()) === 'ready');
  check('compact toolbar present (settings, scores, stats)', (await page.locator('#toolbar button').count()) === 3 && (await page.locator('#controls').count()) === 0);
  await page.click('#btn-settings');
  check('settings dialog opens and pauses the game', (await page.locator('#dlg-settings:not([hidden])').count()) === 1 && (await page.evaluate(() => window.__fk.api.isPaused())));

  // controls: mute toggles and persists
  await page.click('#btn-sfx');
  check('SFX switch mutes', (await page.evaluate(() => window.__fk.audio.settings.sfxMuted)) === true && (await page.textContent('#btn-sfx')).includes('OFF') && (await page.getAttribute('#btn-sfx', 'aria-checked')) === 'false');
  await page.click('#btn-sfx');
  check('SFX button unmutes', (await page.evaluate(() => window.__fk.audio.settings.sfxMuted)) === false);
  await page.fill('#vol-music', '0.2');
  check('music slider updates volume', (await page.evaluate(() => window.__fk.audio.settings.musicVolume)) === 0.2);
  await page.keyboard.press('Escape');
  check('Escape closes settings and resumes', (await page.locator('#modal-root:not([hidden])').count()) === 0 && !(await page.evaluate(() => window.__fk.api.isPaused())));
  check('focus released after the dialog closes (Space cannot re-open it)', (await page.evaluate(() => document.activeElement && document.activeElement.tagName)) === 'BODY');
  await page.waitForTimeout(350); // input grace period after a dialog closes

  // mouse input: click starts the round
  await page.locator('#game').click({ position: { x: 100, y: 100 } });
  await waitState('playing');
  check('mouse click starts a round', true);
  check('music starts on first input', await page.evaluate(() => window.__fk.audio.isMusicPlaying()));
  // keyboard input flaps: vy goes negative right after a press
  await page.keyboard.press('Space');
  const vy = await page.evaluate(() => window.__fk.snapshot().ghost.vy);
  check('Space flaps (upward velocity right after press)', vy < 0, vy);
  check('page did not scroll on Space', (await page.evaluate(() => window.scrollY)) === 0);
  await waitState('gameover', 20000);
  check('falling without input ends the round', true);
  check('music stops at game over', !(await page.evaluate(() => window.__fk.audio.isMusicPlaying())));
  await page.keyboard.press('Space');
  check('Space restarts to ready', (await st()) === 'ready');
  check('score reset to 0 after restart', (await page.evaluate(() => window.__fk.getScore())) === 0);

  // a real scoring round with the bot
  await page.keyboard.press('Space');
  await bot();
  await page.waitForFunction(() => window.__fk.getScore() >= 3, null, { timeout: 60000 });
  check('bot passes 3 pipes (score increments)', true);
  await page.evaluate(() => clearInterval(window.__bot));
  await waitState('gameover', 20000);
  const sum = await page.evaluate(() => window.__fk.analytics.summary());
  check('analytics recorded 2 rounds', sum.rounds === 2, sum.rounds);
  check('analytics recorded jumps and best score', sum.totalJumps > 3 && sum.bestScore >= 3, JSON.stringify({ jumps: sum.totalJumps, best: sum.bestScore }));
  const lb = await page.evaluate(() => window.__fk.leaderboard.top(5));
  check('leaderboard has the scoring round', lb.length === 1 && lb[0].score >= 3, JSON.stringify(lb));
  await page.click('#btn-leaderboard');
  check('scores dialog lists the round', (await page.locator('#lb-list li').first().textContent()).includes(String(lb[0].score)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const remote = await (await page.request.get('http://127.0.0.1:8082/scores')).json();
  check('mock backend received the score (opt-in ?lb=)', remote.scores.some((x) => x.score === lb[0].score && x.name === lb[0].name), JSON.stringify(remote.scores));
  const stored = await page.evaluate(() => Object.keys(localStorage).sort());
  check('only fk.* localStorage keys used', stored.every((k) => k.startsWith('fk.')), stored.join(','));
  await page.waitForTimeout(350);
  await page.click('#btn-settings');
  await page.fill('#inp-name', 'zed!');
  check('initials sanitised', (await page.evaluate(() => window.__fk.api.current.name)) === 'ZED');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: OUT + 'page_ui_gameover.png', fullPage: true });

  // opt-in absence: without ?lb nothing is sent
  const posts = [];
  page.on('request', (r) => { if (r.method() === 'POST') posts.push(r.url()); });
  await page.goto('http://127.0.0.1:8083/app/index.html');
  await page.waitForFunction(() => window.__fk && window.__fk.audio.loadedCount() > 5);
  await page.keyboard.press('Space');
  await waitState('gameover', 20000);
  check('no POST requests without ?lb=', posts.length === 0, posts.join(','));

  // dashboard
  await page.goto('http://127.0.0.1:8083/app/dashboard.html');
  const tiles = await page.locator('.tile').allTextContents();
  check('dashboard shows 8 tiles with data', tiles.length === 8 && tiles[1].startsWith('3'), tiles.join(' | '));
  await page.screenshot({ path: OUT + 'dashboard.png', fullPage: true });
  const external = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => !n.startsWith('http://127.0.0.1:8083')));
  check('dashboard loads nothing external', external.length === 0, external.join(','));

  check('no console errors, warnings, failed or 4xx/5xx requests', problems.length === 0, problems.join(' || '));
  return { passed: checks.filter((c) => c.ok).length, failed: checks.filter((c) => !c.ok).length, checks };
}
