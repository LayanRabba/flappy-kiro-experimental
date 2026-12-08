(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyPrefs = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL saved appearance and performance preferences (audio volume and mute are saved by audio-engine.js).
  // Every field is validated on load and on set, so tampered or stale storage can never put the game in a bad state.
  const STORAGE_KEY = 'fk.prefs.v1';
  const DEFAULTS = { theme: 'midnight', skin: 'original', jump: 'jump_a_blip', name: 'AAA', showPerf: false, audioMode: 'webaudio' };
  const AUDIO_MODES = ['webaudio', 'legacy'];
  const NAME_LENGTH = 3;

  function defaultSanitizeName(raw) {
    return String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, NAME_LENGTH) || DEFAULTS.name;
  }

  // allowed: { theme: string[], skin: string[], jump: string[] }
  function createPrefs(storage, allowed, sanitizeName) {
    const clean = sanitizeName || defaultSanitizeName;
    const check = {
      theme: (v) => (allowed.theme.indexOf(v) >= 0 ? v : null),
      skin: (v) => (allowed.skin.indexOf(v) >= 0 ? v : null),
      jump: (v) => (allowed.jump.indexOf(v) >= 0 ? v : null),
      name: (v) => (typeof v === 'string' ? clean(v) : null),
      showPerf: (v) => (typeof v === 'boolean' ? v : null),
      audioMode: (v) => (AUDIO_MODES.indexOf(v) >= 0 ? v : null),
    };
    const values = Object.assign({}, DEFAULTS);
    try {
      const raw = storage && storage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      if (saved && typeof saved === 'object') {
        for (const key of Object.keys(check)) {
          const ok = check[key](saved[key]);
          if (ok !== null) values[key] = ok;
        }
      }
    } catch (e) { /* corrupt or blocked storage: keep defaults */ }

    return {
      get() { return Object.assign({}, values); },
      // Returns false (and changes nothing) for unknown keys or invalid values.
      set(key, value) {
        if (!Object.prototype.hasOwnProperty.call(check, key)) return false;
        const ok = check[key](value);
        if (ok === null) return false;
        values[key] = ok;
        try { if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(values)); } catch (e) { /* quota or blocked */ }
        return true;
      },
    };
  }
  return { createPrefs, DEFAULTS, AUDIO_MODES, STORAGE_KEY };
});
