(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlappyFx = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // EXPERIMENTAL visual effects. Pure state and maths: drawing stays in game.js, so it is testable in Node.
  const PARTICLE_GRAVITY = 400; // px/s^2
  const BOB_AMPLITUDE = 4; // px
  const BOB_SPEED = 4; // rad/s
  const TILT_UP = -0.45; // rad, nose up after a flap
  const TILT_DOWN = 0.9; // rad, nose down when falling fast
  const TILT_VELOCITY_SCALE = 900; // px/s that maps to 1 rad
  const POP_AMOUNT = 0.5; // extra scale at the peak of a score pop

  // Fixed pool: emit() reuses dead slots, so no allocation happens during play.
  function createParticles(capacity) {
    const items = [];
    for (let i = 0; i < capacity; i++) {
      items.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', active: false });
    }
    return {
      items,
      emit(x, y, count, o, random) {
        const rnd = random || Math.random;
        let spawned = 0;
        for (let i = 0; i < items.length && spawned < count; i++) {
          const p = items[i];
          if (p.active) continue;
          const angle = o.angleMin + (o.angleMax - o.angleMin) * rnd();
          const speed = o.speedMin + (o.speedMax - o.speedMin) * rnd();
          p.x = x; p.y = y;
          p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
          p.maxLife = o.life * (0.6 + 0.4 * rnd()); p.life = p.maxLife;
          p.size = o.size; p.color = o.color; p.active = true;
          spawned++;
        }
        return spawned;
      },
      update(dt) {
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          if (!p.active) continue;
          p.vy += PARTICLE_GRAVITY * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) p.active = false;
        }
      },
      activeCount() {
        let n = 0;
        for (let i = 0; i < items.length; i++) if (items[i].active) n++;
        return n;
      },
      clear() { for (let i = 0; i < items.length; i++) items[i].active = false; },
    };
  }

  function createStars(count, width, height, random) {
    const rnd = random || Math.random;
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({ x: rnd() * width, y: rnd() * height, size: rnd() < 0.2 ? 3 : 2, phase: rnd() * Math.PI * 2, speed: 1 + rnd() * 2 });
    }
    return stars;
  }
  // 0.2 .. 1.0, so a star never fully disappears.
  function starAlpha(star, timeSeconds) {
    return 0.6 + 0.4 * Math.sin(star.phase + timeSeconds * star.speed);
  }
  function scrollStars(stars, dx, width) {
    for (let i = 0; i < stars.length; i++) {
      stars[i].x -= dx;
      if (stars[i].x < -4) stars[i].x += width + 8;
    }
  }

  function ghostBob(timeSeconds) { return Math.sin(timeSeconds * BOB_SPEED) * BOB_AMPLITUDE; }
  function ghostTilt(vy) {
    return Math.min(TILT_DOWN, Math.max(TILT_UP, vy / TILT_VELOCITY_SCALE));
  }
  // 1 at rest, peaks at 1 + POP_AMOUNT halfway through, back to 1 at the end.
  function scorePopScale(age, duration) {
    if (age >= duration || age < 0) return 1;
    return 1 + POP_AMOUNT * Math.sin(Math.PI * (age / duration));
  }
  return { createParticles, createStars, starAlpha, scrollStars, ghostBob, ghostTilt, scorePopScale, TILT_UP, TILT_DOWN, POP_AMOUNT };
});
