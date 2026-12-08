(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyInputGuard = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL helpers that keep menu use from flapping the Ghost. Pure: elements are passed in, so Node tests use fakes.
  const INPUT_GRACE_MS = 200; // ignore game input this long after a menu closes, so the closing click or key never flaps
  const INTERACTIVE_TAGS = ['BUTTON', 'SELECT', 'INPUT', 'TEXTAREA', 'A', 'OPTION', 'LABEL'];
  const MENU_SELECTOR = '[role="dialog"], #toolbar';

  // True when the event target is a control (or inside a menu), so Space and clicks belong to it, not to the game.
  function isInteractiveTarget(target) {
    if (!target) return false;
    const tag = String(target.tagName || '').toUpperCase();
    if (INTERACTIVE_TAGS.indexOf(tag) >= 0) return true;
    if (target.isContentEditable) return true;
    return typeof target.closest === 'function' && !!target.closest(MENU_SELECTOR);
  }
  function shouldIgnoreInput(state) {
    return !!state.paused || state.nowMs < state.blockedUntil;
  }

  // Tracks which dialog is open. Escape closes it; with none open, Escape opens settings (the usual pause key).
  function createModalController(hooks) {
    let current = null;
    return {
      current() { return current; },
      isOpen() { return current !== null; },
      open(name) {
        if (current === name) return;
        const wasOpen = current !== null;
        current = name;
        if (wasOpen) { if (hooks.onChange) hooks.onChange(name); } else if (hooks.onOpen) hooks.onOpen(name);
      },
      close() {
        if (current === null) return false;
        current = null;
        if (hooks.onClose) hooks.onClose();
        return true;
      },
      handleEscape() {
        if (current !== null) { this.close(); return 'closed'; }
        this.open('settings');
        return 'opened';
      },
    };
  }
  return { isInteractiveTarget, shouldIgnoreInput, createModalController, INPUT_GRACE_MS };
});
