(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyThemes = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL: colour palettes only. The game keeps drawing rectangles; a theme just swaps the colours.
  const THEMES = {
    original: {
      label: 'Original', ui: { panel: '#142e3d', surface: '#214656', text: '#effbff', muted: '#c2e2ee', edge: '#70bb82' },
      skyTop: '#89ceed', skyBottom: '#8fd2ed', ground: '#2d4053', groundTop: '#5d7d92',
      groundDark: '#243444', pipe: '#30952e', pipeLight: '#66bf54', pipeDark: '#13720e', pipeOutline: '#155515',
      cloud: '#ffffff', cloudShade: '#e5f5fa', title: '#fff6cf', star: '#e5f5fa', particle: '#66bf54',
    },
    midnight: {
      label: 'Midnight', ui: { panel: '#10192e', surface: '#1b2b46', text: '#edf6ff', muted: '#b6c8df', edge: '#529ac2' },
      skyTop: '#070b1f', skyBottom: '#1b2f5e', ground: '#141b33', groundTop: '#3d5a8c',
      groundDark: '#0d1224', pipe: '#2f8fbf', pipeLight: '#8fdcf5', pipeDark: '#1f6489', pipeOutline: '#081c2c',
      cloud: '#ffffff', cloudShade: '#dcecef', title: '#ffd23f', star: '#ffffff', particle: '#8fdcf5',
    },
    sunset: {
      label: 'Orange Sunset', ui: { panel: '#2d1823', surface: '#4b2631', text: '#fff2dc', muted: '#ead0bb', edge: '#d77d65' },
      skyTop: '#2b1055', skyBottom: '#eb995f', ground: '#4a2511', groundTop: '#c4622d',
      groundDark: '#2d1508', pipe: '#a73937', pipeLight: '#ff9a76', pipeDark: '#7a2418', pipeOutline: '#2a0d08',
      cloud: '#ffd7a8', cloudShade: '#f4a261', title: '#fff1a8', star: '#ffe9c2', particle: '#ffd23f',
    },
    cyberpunk: {
      label: 'Neon Cyberpunk', ui: { panel: '#1b102d', surface: '#30204d', text: '#f8eeff', muted: '#dcc8f4', edge: '#a77af0' },
      skyTop: '#0a0014', skyBottom: '#401659', ground: '#12002b', groundTop: '#ff2bd6',
      groundDark: '#07001a', pipe: '#00e5ff', pipeLight: '#b8fbff', pipeDark: '#0086a3', pipeOutline: '#001a24',
      cloud: '#a78bfa', cloudShade: '#6244a3', title: '#fcee09', star: '#ff2bd6', particle: '#00e5ff',
    },
    retro: {
      label: 'Retro Handheld', ui: { panel: '#182b16', surface: '#294024', text: '#f1ffdc', muted: '#d3e5b5', edge: '#a5be61' },
      skyTop: '#c2d779', skyBottom: '#a1b656', ground: '#306230', groundTop: '#0f380f',
      groundDark: '#0f380f', pipe: '#345b28', pipeLight: '#c9e489', pipeDark: '#0f380f', pipeOutline: '#0f380f',
      cloud: '#e0f8d0', cloudShade: '#9bbc0f', title: '#0f380f', star: '#e0f8d0', particle: '#0f380f',
    },
  };
  const THEME_ORDER = ['original', 'midnight', 'sunset', 'cyberpunk', 'retro'];

  // Unknown names fall back to midnight, the existing default.
  function getTheme(name) {
    return THEMES[name] || THEMES.midnight;
  }
  function nextThemeName(name) {
    const i = THEME_ORDER.indexOf(name);
    return THEME_ORDER[(i + 1) % THEME_ORDER.length];
  }
  return { THEMES, THEME_ORDER, getTheme, nextThemeName };
});
