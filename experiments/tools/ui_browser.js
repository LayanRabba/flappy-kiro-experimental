// Playwright checks for the arcade UI (Playwright MCP browser_run_code_unsafe). Needs the experimental server:
//   python3 -m http.server 8083 --bind 127.0.0.1   (from the repo root)
// Writes screenshots to OUT; copy them to experiments/previews/ui/ afterwards.
async (page) => {
  const OUT = '/kiro-express/.playwright-mcp/exp/ui_';
  const BASE = 'http://127.0.0.1:8083/app/index.html';
  const checks = [];
  const problems = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push('console ' + m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => problems.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) problems.push('http ' + r.status() + ': ' + r.url()); });

  const fk = (fn, arg) => page.evaluate(fn, arg);
  const state = () => fk(() => window.__fk.getState());
  const snap = () => fk(() => window.__fk.snapshot());
  const dlgOpen = (name) => page.locator('#dlg-' + name + ':not([hidden])').count().then((n) => n === 1);
  const anyDialogOpen = () => page.locator('#modal-root:not([hidden])').count().then((n) => n === 1);
  const waitState = (s, t) => page.waitForFunction((x) => window.__fk.getState() === x, s, { timeout: t || 20000 });
  const startBot = () => fk(() => {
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
  const stopBot = () => fk(() => clearInterval(window.__bot));
  const shot = async (name) => { await page.waitForTimeout(220); await page.screenshot({ path: OUT + name }); }; // after the 120 ms pop animation
  const loadGame = async (query) => {
    await page.goto(BASE + (query || ''));
    await page.waitForFunction(() => window.__fk && window.__fk.audio.loadedCount() > 5);
    await page.waitForTimeout(400);
  };

  // ================= desktop =================
  await page.setViewportSize({ width: 1280, height: 800 });
  await loadGame();
  await fk(() => localStorage.clear());
  await loadGame();

  check('compact toolbar: 3 buttons, old control bar gone', (await page.locator('#toolbar button').count()) === 3 && (await page.locator('#controls, #leaderboard').count()) === 0);
  const tb = await page.locator('#toolbar').boundingBox();
  const cv = await page.locator('#game').boundingBox();
  check('toolbar is as wide as the game and sits directly under it', Math.abs(tb.width - cv.width) < 2 && tb.y >= cv.y + cv.height - 1, JSON.stringify({ tb: [tb.x, tb.y, tb.width], cv: [cv.x, cv.y, cv.width, cv.height] }));
  check('canvas keeps the 3:4 aspect ratio', Math.abs(cv.width / cv.height - 0.75) < 0.01, cv.width / cv.height);
  await shot('desktop_ready.png');

  // a scoring round so the scores and stats dialogs have data
  await page.keyboard.press('Space');
  await startBot();
  await page.waitForFunction(() => window.__fk.getScore() >= 3, null, { timeout: 60000 });
  await shot('desktop_playing.png');

  // ---- pause while settings are open ----
  const before = await snap();
  await page.click('#btn-settings');
  check('settings opens from the toolbar', await dlgOpen('settings'));
  check('dialog is labelled and modal', (await page.getAttribute('#dlg-settings', 'role')) === 'dialog' && (await page.getAttribute('#dlg-settings', 'aria-modal')) === 'true');
  const headings = await page.locator('#dlg-settings h3').allTextContents();
  check('sections are Audio, Appearance, Performance', JSON.stringify(headings) === '["AUDIO","APPEARANCE","PERFORMANCE"]', headings.join(','));
  check('game reports paused', await fk(() => window.__fk.api.isPaused()));
  await page.waitForTimeout(150);
  const a = await snap();
  await page.waitForTimeout(700);
  const b = await snap();
  check('nothing moves while paused (ghost, pipes, score)', a.ghost.y === b.ghost.y && a.ghost.vy === b.ghost.vy && JSON.stringify(a.pipes) === JSON.stringify(b.pipes) && a.score === b.score, JSON.stringify({ y: [a.ghost.y, b.ghost.y] }));
  check('the bot was flapping before the pause (so the freeze is real)', before.state === 'playing');
  await shot('desktop_settings_midnight.png');

  // ---- input while the dialog is open ----
  await page.keyboard.press('Space'); // focus is on a control inside the dialog: must not flap
  const c = await snap();
  check('Space inside the dialog does not flap', c.ghost.vy === b.ghost.vy && c.state === 'playing', c.ghost.vy);
  check('first control inside the dialog has focus', await fk(() => !!document.activeElement.closest('#dlg-settings')));
  let trapped = true;
  for (let i = 0; i < 24; i++) { await page.keyboard.press('Tab'); if (!(await fk(() => !!document.activeElement.closest('#dlg-settings')))) trapped = false; }
  check('Tab stays inside the dialog (24 presses)', trapped);
  await page.keyboard.press('Shift+Tab');
  check('Shift+Tab stays inside the dialog', await fk(() => !!document.activeElement.closest('#dlg-settings')));

  // ---- close paths ----
  await page.keyboard.press('Escape');
  check('Escape closes the dialog', !(await anyDialogOpen()));
  check('game resumes', !(await fk(() => window.__fk.api.isPaused())));
  check('focus is not left on a toolbar button', (await fk(() => document.activeElement.tagName)) === 'BODY');
  await stopBot();
  const vyBefore = (await snap()).ghost.vy;
  await page.keyboard.press('Space'); // inside the 200 ms grace period
  const afterGrace = await snap();
  check('Space right after closing is ignored (no accidental jump)', afterGrace.ghost.vy > -400 && afterGrace.ghost.vy >= vyBefore - 1, JSON.stringify([vyBefore, afterGrace.ghost.vy]));
  await page.waitForTimeout(350);
  await waitState('gameover', 20000); // let the Ghost fall
  await page.keyboard.press('Space'); // gameover -> ready
  check('after the grace period input works again', (await state()) === 'ready');

  await page.click('#btn-settings');
  await page.click('#dlg-settings .close');
  check('the X button closes settings', !(await anyDialogOpen()));
  await page.click('#btn-settings');
  await page.click('#dlg-settings .modal-foot .primary');
  check('the DONE button closes settings', !(await anyDialogOpen()));
  await page.click('#btn-settings');
  await page.mouse.click(8, 8); // backdrop
  check('clicking the backdrop closes settings', !(await anyDialogOpen()));
  check('a backdrop click does not flap or start a round', (await state()) === 'ready');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  check('Escape with no dialog open opens settings', await dlgOpen('settings'));
  await page.keyboard.press('Escape');
  check('Escape closes it again', !(await anyDialogOpen()));

  // keyboard on the toolbar: Space activates the focused button and does not flap
  await page.waitForTimeout(300);
  await page.focus('#btn-settings');
  await page.keyboard.press('Space');
  check('Space on a focused toolbar button opens it and does not start a round', (await dlgOpen('settings')) && (await state()) === 'ready');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // ---- scores and stats dialogs ----
  await page.click('#btn-leaderboard');
  check('scores dialog opens with the round just played', (await dlgOpen('leaderboard')) && (await page.locator('#lb-list li').count()) >= 1 && (await page.locator('#lb-list li .pts').first().textContent()) !== '');
  await shot('desktop_scores.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.click('#btn-analytics');
  check('stats dialog shows 6 tiles and a histogram', (await dlgOpen('analytics')) && (await page.locator('#an-tiles .tile').count()) === 6 && (await page.locator('#an-buckets .bar').count()) >= 5);
  check('stats dialog links to the full dashboard', (await page.getAttribute('#dlg-analytics a', 'href')) === 'dashboard.html');
  await shot('desktop_stats.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  // ---- settings take effect, are saved, and survive a reload ----
  await page.click('#btn-settings');
  await page.selectOption('#sel-theme', 'sunset');
  await page.selectOption('#sel-skin', 'pumpkin');
  await page.selectOption('#sel-jump', 'jump_c_boing');
  await page.selectOption('#sel-engine', 'legacy');
  check('engine change shows a reload note', await page.locator('#engine-note:not([hidden])').count() === 1);
  await page.click('#btn-sfx');
  await page.fill('#vol-music', '0.2');
  await page.click('#btn-perf');
  await page.fill('#inp-name', 'kiro');
  const live = await fk(() => ({ theme: window.__fk.api.current.theme, skin: window.__fk.api.current.skin, jump: window.__fk.api.current.jump, name: window.__fk.api.current.name, perf: window.__fk.api.current.showPerf }));
  check('choices apply immediately', live.theme === 'sunset' && live.skin === 'pumpkin' && live.jump === 'jump_c_boing' && live.name === 'KIR' && live.perf === true, JSON.stringify(live));
  check('the dialog accent follows the theme', (await fk(() => document.documentElement.style.getPropertyValue('--accent'))) === '#ff9a76');
  await shot('desktop_settings_sunset.png');
  const saved = await fk(() => ({ prefs: JSON.parse(localStorage.getItem('fk.prefs.v1')), audio: JSON.parse(localStorage.getItem('fk.audio.v1')) }));
  check('preferences saved in localStorage', saved.prefs.theme === 'sunset' && saved.prefs.skin === 'pumpkin' && saved.prefs.jump === 'jump_c_boing' && saved.prefs.name === 'KIR' && saved.prefs.showPerf === true && saved.prefs.audioMode === 'legacy', JSON.stringify(saved.prefs));
  check('audio preferences saved too', saved.audio.sfxMuted === true && saved.audio.musicVolume === 0.2, JSON.stringify(saved.audio));
  await page.keyboard.press('Escape');
  await loadGame(); // plain reload, no URL parameters
  const reloaded = await fk(() => ({ theme: window.__fk.api.current.theme, skin: window.__fk.api.current.skin, jump: window.__fk.api.current.jump, name: window.__fk.api.current.name, perf: window.__fk.api.current.showPerf, mode: window.__fk.audio.mode, s: window.__fk.audio.settings }));
  check('everything is restored after a reload', reloaded.theme === 'sunset' && reloaded.skin === 'pumpkin' && reloaded.jump === 'jump_c_boing' && reloaded.name === 'KIR' && reloaded.perf === true && reloaded.mode === 'legacy' && reloaded.s.sfxMuted === true && reloaded.s.musicVolume === 0.2, JSON.stringify(reloaded));
  await page.click('#btn-settings');
  check('controls show the saved values', (await page.inputValue('#sel-theme')) === 'sunset' && (await page.inputValue('#sel-skin')) === 'pumpkin' && (await page.inputValue('#inp-name')) === 'KIR' && (await page.getAttribute('#btn-sfx', 'aria-checked')) === 'false' && (await page.getAttribute('#btn-perf', 'aria-checked')) === 'true');
  check('a corrupted saved value falls back safely', await (async () => {
    await page.keyboard.press('Escape');
    await fk(() => localStorage.setItem('fk.prefs.v1', JSON.stringify({ theme: 'nope', skin: '<x>', jump: 3, name: '<b>', showPerf: 'y', audioMode: 'x' })));
    await loadGame();
    const v = await fk(() => ({ t: window.__fk.api.current.theme, s: window.__fk.api.current.skin, n: window.__fk.api.current.name, m: window.__fk.audio.mode }));
    return v.t === 'midnight' && v.s === 'original' && v.m === 'webaudio' && /^[A-Z0-9]{1,3}$/.test(v.n);
  })());

  // ---- every theme and every character still selectable ----
  await fk(() => { localStorage.removeItem('fk.prefs.v1'); localStorage.removeItem('fk.audio.v1'); }); // defaults for the showcase shots
  await loadGame();
  const themeOpts = await fk(() => window.__fk.api.themeOptions.map((o) => o.value));
  const skinOpts = await fk(() => window.__fk.api.skinOptions.map((o) => o.value));
  const jumpOpts = await fk(() => window.__fk.api.jumpOptions.map((o) => o.value));
  check('4 themes, 7 characters, 5 jump sounds preserved', themeOpts.length === 4 && skinOpts.length === 7 && jumpOpts.length === 5, [themeOpts, skinOpts, jumpOpts].map((x) => x.join('/')).join(' | '));
  for (const t of themeOpts) {
    await page.click('#btn-settings');
    await page.selectOption('#sel-theme', t);
    await shot('desktop_settings_' + t + '.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    check('theme ' + t + ' applies', (await fk(() => window.__fk.api.current.theme)) === t);
  }
  await page.click('#btn-settings');
  await page.selectOption('#sel-theme', 'midnight');
  await page.selectOption('#sel-skin', 'original');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  // ================= mobile =================
  await page.setViewportSize({ width: 390, height: 844 });
  await loadGame();
  check('mobile: no horizontal scroll', await fk(() => document.documentElement.scrollWidth <= window.innerWidth), await fk(() => document.documentElement.scrollWidth + '/' + window.innerWidth));
  const mcv = await page.locator('#game').boundingBox();
  const mtb = await page.locator('#toolbar').boundingBox();
  check('mobile: canvas fits the width and toolbar fits the screen', mcv.width <= 390 && mtb.y + mtb.height <= 844, JSON.stringify([mcv.width, mtb.y + mtb.height]));
  const targets = await page.locator('#toolbar button').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  check('mobile: toolbar touch targets are at least 44 px tall', targets.every((h) => h >= 44), targets.join(','));
  await shot('mobile_ready.png');
  // a touch pointer on the canvas starts a round
  await fk(() => document.getElementById('game').dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', button: 0, bubbles: true, cancelable: true })));
  check('mobile: a touch on the canvas starts the game', (await state()) === 'playing');
  await shot('mobile_playing.png');
  await page.click('#btn-settings');
  await page.waitForTimeout(250);
  const dlg = await page.locator('#dlg-settings').boundingBox();
  check('mobile: settings fill the screen', dlg.width >= 389 && dlg.height >= 843, JSON.stringify([dlg.width, dlg.height]));
  const sizes = await page.locator('#dlg-settings :is(button, select, input)').evaluateAll((els) => els.filter((e) => e.offsetParent !== null).map((e) => Math.round(e.getBoundingClientRect().height)));
  check('mobile: dialog controls are at least 30 px tall', sizes.every((h) => h >= 30), sizes.join(','));
  check('mobile: dialog has no horizontal overflow', await fk(() => { const d = document.querySelector('#dlg-settings .modal-body'); return d.scrollWidth <= d.clientWidth; }));
  check('mobile: game is paused behind the dialog', await fk(() => window.__fk.api.isPaused()));
  await shot('mobile_settings.png');
  await fk(() => { document.querySelector('#dlg-settings .modal-body').scrollTop = 9999; });
  await shot('mobile_settings_scrolled.png');
  await page.click('#dlg-settings .close');
  check('mobile: the dialog closes with the X', !(await anyDialogOpen()));
  await page.click('#btn-leaderboard');
  await shot('mobile_scores.png');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  check('mobile landscape: no horizontal scroll and canvas is visible', await fk(() => document.documentElement.scrollWidth <= window.innerWidth && document.getElementById('game').getBoundingClientRect().height <= window.innerHeight));
  await shot('mobile_landscape.png');
  await page.setViewportSize({ width: 1280, height: 800 });

  check('no console errors, warnings, failed or 4xx/5xx requests', problems.length === 0, problems.join(' || '));
  return { passed: checks.filter((x) => x.ok).length, failed: checks.filter((x) => !x.ok).length, checks: checks.filter((x) => !x.ok).concat([{ name: 'total checks', ok: true, detail: checks.length }]) };
}
