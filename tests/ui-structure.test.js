'use strict';
// Static checks on the arcade UI: markup, stylesheet and wiring. Behaviour is verified in the browser
// (experiments/tools/ui_browser.js), because Node has no DOM and the project takes no dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(app, f), 'utf8');
const html = read('index.html');
const css = read('style.css');
const ui = read('ui.js');
const game = read('game.js');

const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

test('every id that ui.js looks up exists in index.html', () => {
  const wanted = [...ui.matchAll(/\$\('([a-z-]+)'\)/g)].map((m) => m[1]);
  assert.ok(wanted.length >= 8);
  for (const id of wanted) assert.ok(ids.has(id), 'missing #' + id);
});
test('round buttons are inside the cabinet and the old toolbar is removed', () => {
  assert.doesNotMatch(html, /id="(?:toolbar|dlg-leaderboard|dlg-analytics|btn-main-menu)"/);
  assert.match(html, /id="game-over"[\s\S]*id="btn-restart"[\s\S]*id="btn-settings"[\s\S]*<\/main>/);
});
test('settings are organised into Audio and Appearance sections', () => {
  const settings = html.match(/<section id="dlg-settings"[\s\S]*?<\/section>[\s\S]*?<script src="themes.js"/)[0];
  const headings = [...settings.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(headings, ['AUDIO', 'APPEARANCE']);
});
test('settings retain audio controls and expose a visual character picker', () => {
  const settings = html.match(/<section id="dlg-settings"[\s\S]*?<script src="themes.js"/)[0];
  assert.doesNotMatch(settings, /inp-name|h-performance|sel-engine|perf-readout|sel-skin/);
  for (const id of ['btn-sfx', 'vol-sfx', 'btn-music', 'vol-music', 'sel-jump', 'sel-theme', 'character-options']) {
    assert.ok(settings.includes('id="' + id + '"'), id);
  }
});
test('dialogs are accessible: role, aria-modal, a label and a close button', () => {
  for (const name of ['settings']) {
    const dlg = html.match(new RegExp('<section id="dlg-' + name + '"[^>]*>'))[0];
    assert.match(dlg, /role="dialog"/);
    assert.match(dlg, /aria-modal="true"/);
    assert.match(dlg, /aria-labelledby="ttl-/);
    const block = html.slice(html.indexOf(dlg));
    assert.match(block.slice(0, block.indexOf('</section>\n\n') > 0 ? block.indexOf('</header>') : 600), /data-close/);
  }
  for (const sw of html.match(/<button[^>]*class="switch"[^>]*>/g)) assert.match(sw, /role="switch"/);
});
test('dialogs take focus themselves so Space right after opening presses nothing', () => {
  for (const name of ['settings']) assert.match(html.match(new RegExp('<section id="dlg-' + name + '"[^>]*>'))[0], /tabindex="-1"/);
  assert.match(ui, /function focusDialog\(dialog\) \{ dialog\.focus\(\); \}/);
  assert.doesNotMatch(ui, /querySelector\(FOCUSABLE\)\.focus|first\.focus\(\);\s*\n\s*\}\s*\n\s*function show/);
});
test('Escape closes dialogs and Tab is kept inside them', () => {
  assert.match(ui, /e\.code === 'Escape'/);
  assert.match(ui, /e\.code === 'Tab'/);
});
test('the viewport meta tag and responsive rules exist', () => {
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1/);
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /touch-action: none/);
  assert.match(css, /min-height: 44px/); // touch target size
  assert.match(css, /prefers-reduced-motion/);
});
test('the game freezes while a dialog is open and ignores menu input', () => {
  assert.match(game, /if \(paused\) \{/);
  assert.match(game, /IG\.isInteractiveTarget\(event\.target\)/);
  assert.match(game, /canvas\.addEventListener\('pointerdown'/);
  assert.doesNotMatch(game, /addEventListener\('mousedown'/);
  assert.match(game, /inputBlockedUntil = performance\.now\(\) \+ IG\.INPUT_GRACE_MS/);
});
test('every saved preference goes through prefs.set', () => {
  for (const key of ['theme', 'skin', 'jump', 'name', 'showPerf', 'audioMode']) assert.match(game, new RegExp("prefs\\.set\\('" + key + "'"));
});
test('the skin and jump lists used for validation match the real options', () => {
  const skins = game.match(/const SKIN_NAMES = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
  const jumpNames = game.match(/const JUMP_NAMES = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
  const optionValues = [...game.matchAll(/\{ value: '([a-z_]+)', label: '[A-Za-z]+', file:/g)].map((m) => m[1]);
  assert.deepEqual(jumpNames, optionValues);
  for (const s of skins.filter((n) => n !== 'original')) assert.ok(fs.existsSync(path.join(app, 'assets', 'characters', s + '.png')), s);
});
test('physics and difficulty constants are untouched by the UI work', () => {
  const orig = require('node:child_process').execFileSync('git', ['show', '440b515:app/game.js'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  const grab = (src) => Object.fromEntries([...src.matchAll(/^\s*const ([A-Z][A-Z0-9_]*) = (-?\d+(?:\.\d+)?);/gm)].map((m) => [m[1], Number(m[2])]));
  const before = grab(orig);
  const now = grab(game);
  for (const k of Object.keys(before)) if (!/^(?:PANEL_|GAMEOVER_|READY_HINT_|FONT_SIZE_(?:HINT|GAMEOVER|RESULT|RESTART))/.test(k)) assert.equal(now[k], before[k], k);
});


test('character labels use color names while preserving saved IDs', () => {
  const labels = game.match(/const SKIN_LABELS = \{([^}]+)\}/)[1];
  const entries = [...labels.matchAll(/(\w+): '([^']+)'/g)].map(([, id, label]) => [id, label]);
  assert.deepEqual(entries, [
    ['original', 'Original'], ['classic', 'Blue'], ['shy', 'Pink'],
    ['angry', 'Coral'], ['pumpkin', 'Orange'], ['cyber', 'Purple'], ['retro', 'Lime'],
  ]);
  assert.match(game, /value: name,\s*label: SKIN_LABELS\[name\]/);
  assert.match(ui, /name\.textContent = option\.label/);
  assert.match(ui, /card\.append\(radio, tile\)/);
});
