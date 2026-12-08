(function () {
  'use strict';
  // EXPERIMENTAL DOM glue for the control bar and the leaderboard list. Game state stays in game.js;
  // this file only calls the api object game.js hands over.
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
  // Space on a focused control would click it; blur hands the keyboard back to the game.
  function releaseFocus(el) { el.addEventListener('change', () => el.blur()); el.addEventListener('click', () => { if (el.tagName === 'BUTTON') el.blur(); }); }

  function bind(api) {
    const $ = (id) => document.getElementById(id);
    const sfxBtn = $('btn-sfx'), musicBtn = $('btn-music'), sfxVol = $('vol-sfx'), musicVol = $('vol-music');
    const themeSel = $('sel-theme'), skinSel = $('sel-skin'), jumpSel = $('sel-jump'), nameInp = $('inp-name'), perfBtn = $('btn-perf');
    const list = $('lb-list');
    const s = api.audio.settings;

    function label() {
      sfxBtn.textContent = 'SFX: ' + (s.sfxMuted ? 'OFF' : 'ON');
      musicBtn.textContent = 'MUSIC: ' + (s.musicMuted ? 'OFF' : 'ON');
      sfxBtn.setAttribute('aria-pressed', String(!s.sfxMuted));
      musicBtn.setAttribute('aria-pressed', String(!s.musicMuted));
    }
    sfxVol.value = s.sfxVolume; musicVol.value = s.musicVolume;
    fillSelect(themeSel, api.themeOptions, api.current.theme);
    fillSelect(skinSel, api.skinOptions, api.current.skin);
    fillSelect(jumpSel, api.jumpOptions, api.current.jump);
    nameInp.value = api.current.name;

    sfxBtn.addEventListener('click', () => { api.audio.setSfxMuted(!s.sfxMuted); label(); });
    musicBtn.addEventListener('click', () => { api.audio.setMusicMuted(!s.musicMuted); label(); });
    sfxVol.addEventListener('input', () => api.audio.setSfxVolume(sfxVol.value));
    musicVol.addEventListener('input', () => api.audio.setMusicVolume(musicVol.value));
    themeSel.addEventListener('change', () => api.setTheme(themeSel.value));
    skinSel.addEventListener('change', () => api.setSkin(skinSel.value));
    jumpSel.addEventListener('change', () => api.setJump(jumpSel.value));
    nameInp.addEventListener('input', () => api.setName(nameInp.value));
    perfBtn.addEventListener('click', () => api.togglePerf());
    [sfxBtn, musicBtn, themeSel, skinSel, jumpSel, perfBtn, sfxVol, musicVol].forEach(releaseFocus);
    label();

    function renderLeaderboard() {
      list.textContent = ''; // textContent only: names are sanitised, but never trust innerHTML
      const rows = api.leaderboardTop();
      if (rows.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'No scores yet';
        list.appendChild(li);
      }
      for (const r of rows) {
        const li = document.createElement('li');
        li.textContent = r.name + '  ' + r.score;
        list.appendChild(li);
      }
    }
    renderLeaderboard();
    return { renderLeaderboard, syncSelects() { themeSel.value = api.current.theme; skinSel.value = api.current.skin; jumpSel.value = api.current.jump; } };
  }
  window.FlappyUi = { bind };
})();
