// Playwright script (run through the Playwright MCP browser_run_code_unsafe tool, filename=this file).
// For every theme: load the game, capture ready / playing / game over canvas screenshots, collect console errors.
// Needs the experimental server: python3 -m http.server 8083 --bind 127.0.0.1 (from the repo root).
async (page) => {
  const OUT = '/home/participant/flappy-kiro-experimental/experiments/previews/';
  const BASE = 'http://127.0.0.1:8083/app/index.html';
  const plan = [['midnight', 'classic'], ['sunset', 'pumpkin'], ['cyberpunk', 'cyber'], ['retro', 'retro']];
  const results = [];
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  for (const [theme, skin] of plan) {
    await page.goto(BASE + '?theme=' + theme + '&skin=' + skin);
    await page.waitForFunction(() => window.__fk && window.__fk.audio.loadedCount() > 5);
    await page.waitForTimeout(600);
    const canvas = page.locator('#game');
    await canvas.screenshot({ path: OUT + 'theme_' + theme + '_ready.png' });
    await page.keyboard.press('Space'); // real keyboard: ready -> playing
    await page.evaluate(() => {
      window.__bot = setInterval(() => {
        const s = window.__fk.snapshot();
        if (s.state !== 'playing') return;
        const g = s.ghost;
        const next = s.pipes.find((p) => p.x + s.pipeWidth > g.x);
        const target = next ? next.gapY + next.gapH * 0.55 : 300;
        if (g.y + g.h / 2 > target && g.vy > -100) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
      }, 16);
    });
    await page.waitForFunction(() => window.__fk.getScore() >= 2 || window.__fk.getState() === 'gameover', null, { timeout: 30000 });
    await canvas.screenshot({ path: OUT + 'theme_' + theme + '_playing.png' });
    const playingScore = await page.evaluate(() => window.__fk.getScore());
    await page.evaluate(() => clearInterval(window.__bot)); // stop flapping so the Ghost falls
    await page.waitForFunction(() => window.__fk.getState() === 'gameover', null, { timeout: 15000 });
    await page.waitForTimeout(150);
    await canvas.screenshot({ path: OUT + 'theme_' + theme + '_gameover.png' });
    results.push({ theme, skin, scoreWhenCaptured: playingScore });
  }
  return { results, consoleProblems: errors };
}
