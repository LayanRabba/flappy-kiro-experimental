#!/usr/bin/env node
'use strict';
// Writes experiments/showcase.html from the asset manifests. Static page, relative links only, no scripts.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const audio = JSON.parse(fs.readFileSync(path.join(root, 'assets/audio/manifest.json'), 'utf8'));
const sprites = JSON.parse(fs.readFileSync(path.join(root, 'assets/sprites/manifest.json'), 'utf8'));
const list = (m) => (Array.isArray(m) ? m : m.files || m.assets || Object.values(m));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const themes = ['midnight', 'sunset', 'cyberpunk', 'retro'];
let html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Flappy Kiro experiments: showcase</title>
<style>body{background:#1b1b2f;color:#e8e8f0;font:14px "Courier New",monospace;max-width:1100px;margin:20px auto;padding:0 12px}
h1,h2{color:#ffd23f}img{image-rendering:pixelated;max-width:100%}.grid{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;text-align:center}
figcaption{font-size:12px;color:#9aa}table{border-collapse:collapse;width:100%}td,th{border:1px solid #5a5a8a;padding:3px 6px;text-align:left}audio{width:260px}</style></head><body>
<h1>Flappy Kiro experiments: showcase</h1>
<p>Open from the repository root: <code>python3 -m http.server 8083 --bind 127.0.0.1</code>, then <code>/experiments/showcase.html</code>. All art and sound were generated locally (see EXPERIMENTS.md).</p>
<h2>Themes in the running game (Playwright screenshots)</h2><div class="grid">`;
for (const t of themes) for (const s of ['ready', 'playing', 'gameover']) {
  const f = `previews/theme_${t}_${s}.png`;
  if (fs.existsSync(path.join(root, f))) html += `<figure><img src="${f}" width="200" alt="${t} ${s}"><figcaption>${t} / ${s}</figcaption></figure>`;
}
html += `</div><h2>Static theme compositions (generated)</h2><div class="grid">`;
for (const t of themes) html += `<figure><img src="previews/theme_${t}_preview.png" width="200" alt="${t}"><figcaption>${t}</figcaption></figure>`;
html += `</div><h2>Ghost characters</h2><img src="previews/sprites_contact_sheet.png" width="800" alt="ghost contact sheet">
<h2>All sprites (${list(sprites).length})</h2><div class="grid">`;
for (const e of list(sprites)) html += `<figure><img src="assets/sprites/${esc(e.file)}" height="${Math.min(96, Math.max(48, e.height))}" alt="${esc(e.file)}"><figcaption>${esc(e.file)}<br>${e.width}x${e.height}</figcaption></figure>`;
html += `</div><h2>Arcade UI (settings, scores, stats; desktop and phone)</h2><div class="grid">`;
const uiDir = path.join(root, 'previews/ui');
for (const f of fs.existsSync(uiDir) ? fs.readdirSync(uiDir).sort() : []) html += `<figure><img src="previews/ui/${esc(f)}" height="260" alt="${esc(f)}"><figcaption>${esc(f.replace('.png', ''))}</figcaption></figure>`;
html += `</div><h2>Analytics dashboard</h2><div class="grid"><figure><img src="previews/dashboard.png" width="380" alt="dashboard"><figcaption>local analytics dashboard</figcaption></figure></div>
<h2>Audio (${list(audio).length} files, procedurally synthesised)</h2><img src="previews/audio_waveforms.png" width="900" alt="waveforms">
<table><tr><th>File</th><th>Kind</th><th>Seconds</th><th>Peak</th><th>Play</th></tr>`;
for (const e of list(audio)) html += `<tr><td>${esc(e.file)}<br><small>${esc(e.description || '')}</small></td><td>${esc(e.kind)}</td><td>${e.duration_s}</td><td>${e.peak}</td><td><audio controls preload="none" src="assets/audio/${esc(e.file)}"></audio></td></tr>`;
html += `</table></body></html>\n`;
fs.writeFileSync(path.join(root, 'showcase.html'), html);
console.log('wrote experiments/showcase.html');
