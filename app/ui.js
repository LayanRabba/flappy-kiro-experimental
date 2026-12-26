(function () {
  'use strict';
  // EXPERIMENTAL DOM glue: the settings dialog. Game state stays in game.js; this file only
  // calls the api object game.js hands over. Opening any dialog pauses the game, closing it resumes.
  const IG = window.FlappyInputGuard;
  const T = window.FlappyThemes;
  const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="radio"]:not(:checked)), a[href]';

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

  // Dialog colours follow the active theme (light accents on a dark panel keep text readable in every theme).
  function applyAccent(themeName) {
    const t = T.getTheme(themeName);
    const style = document.documentElement.style;
    style.setProperty('--accent', t.pipeLight);
    style.setProperty('--edge', t.ui.edge);
    style.setProperty('--panel', t.ui.panel);
    style.setProperty('--panel-2', t.ui.surface);
    style.setProperty('--text', t.ui.text);
    style.setProperty('--muted', t.ui.muted);
  }

  function bind(api) {
    const $ = (id) => document.getElementById(id);
    const root = $('modal-root');
    const dialogs = { settings: $('dlg-settings') };
    const openers = { settings: [$('btn-start-settings'), $('btn-settings')] };
    const s = api.audio.settings;
    const sfxBtn = $('btn-sfx'), musicBtn = $('btn-music');
    const sfxVol = $('vol-sfx'), musicVol = $('vol-music');
    const themeSel = $('sel-theme'), jumpSel = $('sel-jump');
    const characterOptions = $('character-options');

    for (const option of api.skinOptions) {
      const card = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'character';
      radio.value = option.value;
      radio.checked = api.current.skin === option.value;
      radio.addEventListener('change', () => api.setSkin(option.value));

      const tile = document.createElement('span');
      const thumbnail = document.createElement('img');
      thumbnail.src = option.image;
      thumbnail.alt = '';
      const name = document.createElement('span');
      name.textContent = option.label;
      tile.append(thumbnail, name);
      card.append(radio, tile);
      characterOptions.append(card);
    }

    function setSwitch(btn, on) {
      btn.setAttribute('aria-checked', String(on));
      btn.textContent = on ? 'ON' : 'OFF';
    }
    function syncAudioSwitches() { setSwitch(sfxBtn, !s.sfxMuted); setSwitch(musicBtn, !s.musicMuted); }

    // ---- fill controls from the saved state ----
    sfxVol.value = s.sfxVolume;
    musicVol.value = s.musicVolume;
    fillSelect(themeSel, api.themeOptions, api.current.theme);
    fillSelect(jumpSel, api.jumpOptions, api.current.jump);
    syncAudioSwitches();
    applyAccent(api.current.theme);

    // ---- control wiring (each change is saved by the api) ----
    sfxBtn.addEventListener('click', () => { api.audio.setSfxMuted(!s.sfxMuted); syncAudioSwitches(); });
    musicBtn.addEventListener('click', () => { api.audio.setMusicMuted(!s.musicMuted); syncAudioSwitches(); });
    sfxVol.addEventListener('input', () => api.audio.setSfxVolume(sfxVol.value));
    musicVol.addEventListener('input', () => api.audio.setMusicVolume(musicVol.value));
    themeSel.addEventListener('change', () => { api.setTheme(themeSel.value); applyAccent(api.current.theme); });
    jumpSel.addEventListener('change', () => api.setJump(jumpSel.value));

    // ---- modal state: pause on open, resume on close ----
    // Focus the dialog itself, not its first button: Space or Enter right after opening must not press anything.
    // The first Tab then reaches the first control.
    function focusDialog(dialog) { dialog.focus(); }
    function show(name) {
      root.hidden = false;
      document.body.classList.add('modal-open');
      for (const key of Object.keys(dialogs)) {
        dialogs[key].hidden = key !== name;
        for (const button of openers[key]) button.setAttribute('aria-expanded', String(key === name && !button.closest('[hidden]')));
      }
      focusDialog(dialogs[name]);
    }
    const modal = IG.createModalController({
      onOpen(name) { api.setPaused(true); show(name); },
      onChange(name) { show(name); },
      onClose() {
        root.hidden = true;
        document.body.classList.remove('modal-open');
        for (const key of Object.keys(dialogs)) { dialogs[key].hidden = true; for (const button of openers[key]) button.setAttribute('aria-expanded', 'false'); }
        // Blur instead of returning focus to the opener: a focused Settings button would turn the next Space into
        // "open settings again" instead of a flap.
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        api.setPaused(false);
      },
    });

    for (const key of Object.keys(openers)) {
      for (const button of openers[key]) button.addEventListener('click', () => modal.open(key));
    }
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
      open: (name) => modal.open(name),
      close: () => modal.close(),
      isOpen: () => modal.isOpen(),
      current: () => modal.current(),
    };
  }
  window.FlappyUi = { bind };
})();
