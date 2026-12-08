(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyAudio = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL audio engine with two interchangeable back ends so they can be compared:
  //   'webaudio': every file is fetched and decoded once at startup; each play starts a cheap BufferSource.
  //   'legacy'  : the original approach, one HTMLAudioElement per file, currentTime = 0 then play().
  // Environment objects are injected so the logic can be tested in Node with fakes.
  const STORAGE_KEY = 'fk.audio.v1';
  const DEFAULT_SETTINGS = { sfxVolume: 0.7, musicVolume: 0.35, sfxMuted: false, musicMuted: false };

  function clampVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.min(1, Math.max(0, n));
  }
  // Gain actually applied: muted means silent regardless of the slider.
  function effectiveVolume(volume, muted) {
    return muted ? 0 : clampVolume(volume);
  }

  function createAudioEngine(env) {
    const mode = env.mode === 'legacy' ? 'legacy' : 'webaudio';
    const now = env.now || (() => Date.now());
    const perf = env.perf || null;
    const settings = Object.assign({}, DEFAULT_SETTINGS, loadSettings());
    const buffers = {}; // webaudio: name -> AudioBuffer
    const elements = {}; // legacy: name -> HTMLAudioElement
    let ctx = null, sfxGain = null, musicGain = null;
    let musicSource = null, musicElement = null, musicName = null;
    let pausedByMenu = false;

    function loadSettings() {
      try {
        const raw = env.storage && env.storage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (e) { return {}; }
    }
    function persist() {
      try { if (env.storage) env.storage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
    }
    function applyGains() {
      if (sfxGain) sfxGain.gain.value = effectiveVolume(settings.sfxVolume, settings.sfxMuted);
      if (musicGain) musicGain.gain.value = effectiveVolume(settings.musicVolume, settings.musicMuted);
      if (musicElement) musicElement.volume = effectiveVolume(settings.musicVolume, settings.musicMuted);
    }
    function ensureContext() {
      if (ctx || mode !== 'webaudio') return;
      ctx = new env.AudioContextCtor();
      sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.connect(ctx.destination);
      applyGains();
    }

    return {
      mode,
      settings,
      // files: { name: url }. Resolves when everything is decoded (webaudio) or requested (legacy).
      load(files) {
        const names = Object.keys(files);
        if (mode === 'legacy') {
          for (const name of names) {
            const el = new env.AudioCtor(files[name]);
            el.preload = 'auto';
            elements[name] = el;
          }
          return Promise.resolve(names.length);
        }
        ensureContext();
        return Promise.all(names.map((name) =>
          env.fetchFn(files[name])
            .then((r) => r.arrayBuffer())
            .then((data) => ctx.decodeAudioData(data))
            .then((buf) => { buffers[name] = buf; })
            .catch(() => { /* a missing file only silences that sound */ })
        )).then(() => names.length);
      },
      // Browsers keep the context suspended until a user gesture; call this from the first input.
      resume() {
        ensureContext();
        if (ctx && ctx.state === 'suspended') {
          const p = ctx.resume();
          if (p && p.catch) p.catch(() => {});
        }
      },
      playSfx(name) {
        if (effectiveVolume(settings.sfxVolume, settings.sfxMuted) === 0) return false;
        const t0 = now();
        let played = false;
        if (mode === 'webaudio') {
          const buf = buffers[name];
          if (ctx && buf) {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(sfxGain);
            src.start(0);
            played = true;
          }
        } else {
          const el = elements[name];
          if (el) {
            el.volume = effectiveVolume(settings.sfxVolume, settings.sfxMuted);
            el.currentTime = 0;
            const result = el.play();
            if (result && result.catch) result.catch(() => {}); // blocked before the first gesture
            played = true;
          }
        }
        if (perf) perf.recordAudioCost(mode, now() - t0);
        return played;
      },
      startMusic(name) {
        if (musicName === name) return;
        this.stopMusic();
        if (mode === 'webaudio') {
          if (!ctx || !buffers[name]) return;
          musicSource = ctx.createBufferSource();
          musicSource.buffer = buffers[name];
          musicSource.loop = true;
          musicSource.connect(musicGain);
          musicSource.start(0);
        } else {
          if (!elements[name]) return;
          musicElement = elements[name];
          musicElement.loop = true;
          musicElement.volume = effectiveVolume(settings.musicVolume, settings.musicMuted);
          musicElement.currentTime = 0;
          const p = musicElement.play();
          if (p && p.catch) p.catch(() => {});
        }
        musicName = name;
      },
      stopMusic() {
        if (musicSource) { try { musicSource.stop(); } catch (e) { /* already stopped */ } musicSource = null; }
        if (musicElement) { musicElement.pause(); musicElement.loop = false; musicElement = null; }
        musicName = null;
      },
      isMusicPlaying() { return musicName !== null; },
      // Freezes all sound while a menu is open. Only resumes what this call suspended, so a context that is still
      // waiting for the first gesture is never started by closing a menu.
      setPaused(paused) {
        if (mode === 'webaudio') {
          if (!ctx) return;
          if (paused && ctx.state === 'running') { pausedByMenu = true; const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); }
          else if (!paused && pausedByMenu) { pausedByMenu = false; const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
        } else if (musicElement) {
          if (paused) { pausedByMenu = true; musicElement.pause(); }
          else if (pausedByMenu) { pausedByMenu = false; const p = musicElement.play(); if (p && p.catch) p.catch(() => {}); }
        }
      },
      setSfxVolume(v) { settings.sfxVolume = clampVolume(v); applyGains(); persist(); },
      setMusicVolume(v) { settings.musicVolume = clampVolume(v); applyGains(); persist(); },
      setSfxMuted(m) { settings.sfxMuted = !!m; applyGains(); persist(); },
      setMusicMuted(m) { settings.musicMuted = !!m; applyGains(); persist(); },
      loadedCount() { return mode === 'webaudio' ? Object.keys(buffers).length : Object.keys(elements).length; },
    };
  }
  return { createAudioEngine, clampVolume, effectiveVolume, DEFAULT_SETTINGS, STORAGE_KEY };
});
