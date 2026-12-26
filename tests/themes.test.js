'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { THEMES, THEME_ORDER, getTheme, nextThemeName } = require('../app/themes.js');

const REQUIRED = ['skyTop', 'skyBottom', 'ground', 'groundTop', 'groundDark', 'pipe', 'pipeLight', 'pipeDark', 'pipeOutline', 'cloud', 'cloudShade', 'title', 'star', 'particle'];

test('five themes exist in a fixed order', () => {
  assert.deepEqual(THEME_ORDER, ['original', 'midnight', 'sunset', 'cyberpunk', 'retro']);
});
test('every theme defines every colour as #rrggbb', () => {
  for (const name of THEME_ORDER) {
    for (const key of REQUIRED) assert.match(THEMES[name][key], /^#[0-9a-f]{6}$/i, name + '.' + key);
  }
});
test('midnight keeps its published palette', () => {
  assert.equal(THEMES.midnight.skyTop, '#070b1f');
  assert.equal(THEMES.midnight.pipe, '#2f8fbf');
  assert.equal(THEMES.midnight.title, '#ffd23f');
});
test('unknown theme names fall back to midnight, and cycling wraps', () => {
  assert.equal(getTheme('nope'), THEMES.midnight);
  assert.equal(nextThemeName('retro'), 'original');
  assert.equal(nextThemeName('midnight'), 'sunset');
});

test('Original uses sampled reference colors under its own saved theme key', () => {
  const original = getTheme('original');
  assert.equal(original.label, 'Original');
  assert.equal(original.skyTop, '#89ceed');
  assert.equal(original.pipe, '#30952e');
  assert.equal(original.cloud, '#ffffff');
  assert.equal(getTheme('midnight').label, 'Midnight');
});
