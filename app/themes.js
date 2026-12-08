(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyThemes = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL: colour palettes only. The game keeps drawing rectangles; a theme just swaps the colours.
  const THEMES = {
    midnight: {
      label: 'Midnight', skyTop: '#070b1f', skyBottom: '#1b2f5e', ground: '#141b33', groundTop: '#3d5a8c',
      groundDark: '#0d1224', pipe: '#2f8fbf', pipeLight: '#8fdcf5', pipeDark: '#1f6489', pipeOutline: '#081c2c',
      cloud: '#ffffff', cloudShade: '#dcecef', title: '#ffd23f', star: '#ffffff', particle: '#8fdcf5',
    },
    sunset: {
      label: 'Orange Sunset', skyTop: '#2b1055', skyBottom: '#ff8c42', ground: '#4a2511', groundTop: '#c4622d',
      groundDark: '#2d1508', pipe: '#b8412e', pipeLight: '#ff9a76', pipeDark: '#7a2418', pipeOutline: '#2a0d08',
      cloud: '#ffd7a8', cloudShade: '#f4a261', title: '#fff1a8', star: '#ffe9c2', particle: '#ffd23f',
    },
    cyberpunk: {
      label: 'Neon Cyberpunk', skyTop: '#0a0014', skyBottom: '#3a0a5e', ground: '#12002b', groundTop: '#ff2bd6',
      groundDark: '#07001a', pipe: '#00e5ff', pipeLight: '#b8fbff', pipeDark: '#0086a3', pipeOutline: '#001a24',
      cloud: '#7a3cff', cloudShade: '#4b1fb0', title: '#fcee09', star: '#ff2bd6', particle: '#00e5ff',
    },
    retro: {
      label: 'Retro Handheld', skyTop: '#9bbc0f', skyBottom: '#8bac0f', ground: '#306230', groundTop: '#0f380f',
      groundDark: '#0f380f', pipe: '#306230', pipeLight: '#9bbc0f', pipeDark: '#0f380f', pipeOutline: '#0f380f',
      cloud: '#e0f8d0', cloudShade: '#9bbc0f', title: '#0f380f', star: '#e0f8d0', particle: '#0f380f',
    },
  };
  const THEME_ORDER = ['midnight', 'sunset', 'cyberpunk', 'retro'];

  // Unknown names fall back to midnight, the original look.
  function getTheme(name) {
    return THEMES[name] || THEMES.midnight;
  }
  function nextThemeName(name) {
    const i = THEME_ORDER.indexOf(name);
    return THEME_ORDER[(i + 1) % THEME_ORDER.length];
  }
  return { THEMES, THEME_ORDER, getTheme, nextThemeName };
});
