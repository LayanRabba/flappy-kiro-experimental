(function () {
  'use strict';
  // EXPERIMENTAL DOM glue: toolbar, settings, scores and stats dialogs. Game state stays in game.js; this file only
  // calls the api object game.js hands over. Opening any dialog pauses the game, closing it resumes.
  const IG = window.FlappyInputGuard;
  const T = window.FlappyThemes;
  const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href]';

  function fillSelect(select, options, current) {
    select.textContent = '';
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      select.appendChild(opt);
    }
    select.value = current;
  }
  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text; // textContent only: nothing here ever goes through innerHTML
    if (cls) e.className = cls;
    return e;
  }

  // Dialog colours follow the active theme (light accents on a dark panel keep text readable in every theme).
  function applyAccent(themeName) {
    const t = T.getTheme(themeName);
    const style = document.documentElement.style;
    style.setProperty('--accent', t.pipeLight);
    style.setProperty('--edge', t.pipe);
  }

  function bind(api) {
    const $ = (id) => document.getElementById(id);
    const root = $('modal-root');
    const dialogs = { settings: $('dlg-settings'), leaderboard: $('dlg-leaderboard'), analytics: $('dlg-analytics') };
    const openers = { settings: $('btn-settings'), leaderboard: $('btn-leaderboard'), analytics: $('btn-analytics') };
    const s = api.audio.settings;
    const sfxBtn = $('btn-sfx'), musicBtn = $('btn-music'), perfBtn = $('btn-perf');
    const sfxVol = $('vol-sfx'), musicVol = $('vol-music');
    const themeSel = $('sel-theme'), skinSel = $('sel-skin'), jumpSel = $('sel-jump'), engineSel = $('sel-engine'), nameInp = $('inp-name');
    const engineNote = $('engine-note');

    function setSwitch(btn, on) {
      btn.setAttribute('aria-checked', String(on));
      btn.textContent = on ? 'ON' : 'OFF';
    }
    function syncAudioSwitches() { setSwitch(sfxBtn, !s.sfxMuted); setSwitch(musicBtn, !s.musicMuted); }

    // ---- fill controls from the saved state ----
    sfxVol.value = s.sfxVolume;
    musicVol.value = s.musicVolume;
    fillSelect(themeSel, api.themeOptions, api.current.theme);
    fillSelect(skinSel, api.skinOptions, api.current.skin);
    fillSelect(jumpSel, api.jumpOptions, api.current.jump);
    fillSelect(engineSel, [{ value: 'webaudio', label: 'Web Audio (decoded)' }, { value: 'legacy', label: 'Classic (HTMLAudio)' }], api.current.audioMode);
    nameInp.value = api.current.name;
    setSwitch(perfBtn, api.current.showPerf);
    syncAudioSwitches();
    applyAccent(api.current.theme);

    // ---- control wiring (each change is saved by the api) ----
    sfxBtn.addEventListener('click', () => { api.audio.setSfxMuted(!s.sfxMuted); syncAudioSwitches(); });
    musicBtn.addEventListener('click', () => { api.audio.setMusicMuted(!s.musicMuted); syncAudioSwitches(); });
    sfxVol.addEventListener('input', () => api.audio.setSfxVolume(sfxVol.value));
    musicVol.addEventListener('input', () => api.audio.setMusicVolume(musicVol.value));
    themeSel.addEventListener('change', () => { api.setTheme(themeSel.value); applyAccent(api.current.theme); });
    skinSel.addEventListener('change', () => api.setSkin(skinSel.value));
    jumpSel.addEventListener('change', () => api.setJump(jumpSel.value));
    nameInp.addEventListener('input', () => api.setName(nameInp.value));
    perfBtn.addEventListener('click', () => { api.setShowPerf(!api.current.showPerf); setSwitch(perfBtn, api.current.showPerf); });
    engineSel.addEventListener('change', () => { api.setAudioMode(engineSel.value); engineNote.hidden = engineSel.value === api.bootAudioMode; });
    $('btn-reload').addEventListener('click', () => window.location.reload());

    // ---- dialog contents, rebuilt each time a dialog opens ----
    function renderLeaderboard() {
      const list = $('lb-list');
      list.textContent = '';
      const rows = api.leaderboardTop(10);
      if (rows.length === 0) {
        const li = el('li', 'No scores yet. Play a round!', 'empty');
        list.appendChild(li);
      }
      for (const r of rows) {
        const li = el('li');
        li.appendChild(el('span', r.name, 'name'));
        li.appendChild(el('span', String(r.score), 'pts'));
        list.appendChild(li);
      }
    }
    function renderAnalytics() {
      const a = api.analyticsSummary();
      const tiles = [['ROUNDS', a.rounds], ['BEST', a.bestScore], ['AVG SCORE', a.avgScore.toFixed(1)], ['JUMPS/S', a.jumpsPerSecond.toFixed(2)], ['AVG ROUND', a.avgRoundSeconds.toFixed(1) + 's'], ['PLAY TIME', Math.round(a.totalPlaySeconds) + 's']];
      const box = $('an-tiles');
      box.textContent = '';
      for (const [label, value] of tiles) {
        const t = el('div', undefined, 'tile');
        t.appendChild(el('b', String(value)));
        t.appendChild(document.createTextNode(label));
        box.appendChild(t);
      }
      const max = Math.max(1, ...a.scoreBuckets.map((b) => b.count));
      const bars = $('an-buckets');
      bars.textContent = '';
      for (const b of a.scoreBuckets) {
        const row = el('div', undefined, 'bar');
        row.appendChild(el('span', b.label, 'lab'));
        const fill = el('span', undefined, 'fill');
        fill.style.width = Math.round((b.count / max) * 55) + '%';
        row.appendChild(fill);
        row.appendChild(el('span', String(b.count)));
        bars.appendChild(row);
      }
    }
    function renderPerf() {
      const r = api.perfSummary();
      $('perf-readout').textContent = r.frames > 0
        ? 'Last run: ' + r.fps.toFixed(0) + ' FPS, avg ' + r.overall.avgMs.toFixed(1) + ' ms, p95 ' + r.overall.p95Ms.toFixed(1) + ' ms, ' + r.overall.jankFrames + ' slow frames'
        : 'No frame data yet.';
    }
    const renderers = { settings: renderPerf, leaderboard: renderLeaderboard, analytics: renderAnalytics };

    // ---- modal state: pause on open, resume on close ----
    // Focus the dialog itself, not its first button: Space or Enter right after opening must not press anything.
    // The first Tab then reaches the first control.
    function focusDialog(dialog) { dialog.focus(); }
    function show(name) {
      root.hidden = false;
      document.body.classList.add('modal-open');
      for (const key of Object.keys(dialogs)) {
        dialogs[key].hidden = key !== name;
        openers[key].setAttribute('aria-expanded', String(key === name));
      }
      renderers[name]();
      focusDialog(dialogs[name]);
    }
    const modal = IG.createModalController({
      onOpen(name) { api.setPaused(true); show(name); },
      onChange(name) { show(name); },
      onClose() {
        root.hidden = true;
        document.body.classList.remove('modal-open');
        for (const key of Object.keys(dialogs)) { dialogs[key].hidden = true; openers[key].setAttribute('aria-expanded', 'false'); }
        // Blur instead of returning focus to the opener: a focused toolbar button would turn the next Space into
        // "open settings again" instead of a flap.
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        api.setPaused(false);
      },
    });

    for (const key of Object.keys(openers)) openers[key].addEventListener('click', () => modal.open(key));
    root.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-close]')) modal.close(); });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        modal.handleEscape();
        return;
      }
      if (e.code === 'Tab' && modal.isOpen()) { // keep keyboard focus inside the open dialog
        const items = Array.from(dialogs[modal.current()].querySelectorAll(FOCUSABLE)).filter((n) => n.offsetParent !== null);
        if (items.length === 0) return;
        const first = items[0], last = items[items.length - 1];
        const dlg = dialogs[modal.current()];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dlg || !dlg.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    return {
      refresh() { if (modal.current()) renderers[modal.current()](); },
      open: (name) => modal.open(name),
      close: () => modal.close(),
      isOpen: () => modal.isOpen(),
      current: () => modal.current(),
    };
  }
  window.FlappyUi = { bind };
})();
