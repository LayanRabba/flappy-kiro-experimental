(() => {
  'use strict';

  // ---- Tuning constants (px, seconds) ----
  const CANVAS_WIDTH = 480;
  const CANVAS_HEIGHT = 640;
  const GROUND_HEIGHT = 80;
  const MAX_DT = 0.05; // s; clamp so returning from another tab does not teleport objects
  const GRAVITY = 1500; // px/s^2
  const FLAP_VELOCITY = 430; // px/s
  const PIPE_SPEED = 160; // px/s
  const CLOUD_SPEED_FRACTION = 0.4; // of PIPE_SPEED
  const CLOUD_COUNT = 3;
  const CLOUD_MIN_WIDTH = 64; // px
  const CLOUD_MAX_WIDTH = 128; // px
  const CLOUD_MIN_HEIGHT = 24; // px
  const CLOUD_MAX_HEIGHT = 40; // px
  const CLOUD_MIN_Y = 20; // px
  const CLOUD_MAX_Y = 300; // px, keeps Clouds in the upper sky
  const CLOUD_RESPAWN_OFFSET = 40; // px, max extra distance beyond the right edge on recycle
  // Min empty space between any two Clouds (all sides). 48 px reads as clearly separate shapes. The tightest
  // case, 3 * 128 + 2 * 48 = 480 px, just fits the width, so the equal-slot fallback in placeClouds still works
  // (slot = 160 px, usable = 160 - 48 = 112 px; wider Clouds shrink to fit, never below CLOUD_MIN_WIDTH).
  const CLOUD_MIN_GAP = 48; // px
  const CLOUD_MAX_TRIES = 30; // random placements per Cloud before the slot fallback
  const PIPE_GAP_HEIGHT = 170; // px
  const PIPE_SPACING = 240; // px
  const MAX_GAP_DELTA = 140; // px
  const PIPE_WIDTH = 64; // px
  const PIPE_CAP_HEIGHT = 24; // px
  const PIPE_CAP_OVERHANG = 4; // px each side
  const PIPE_EDGE = 8; // px, light/dark shading strip width
  const GAP_EDGE_MARGIN = 60; // px, min distance of a gap from the top and the ground
  const HITBOX_MARGIN = 6; // px
  const GHOST_START_X = 120; // px
  const GHOST_START_Y = 280; // px
  const GHOST_WIDTH = 48; // px; the sprite is pre-scaled once on load to this width

  let COLOR_SKY_TOP = '#070b1f';
  let COLOR_SKY_BOTTOM = '#1b2f5e';
  let COLOR_GROUND = '#141b33';
  let COLOR_GROUND_TOP = '#3d5a8c';
  let COLOR_GROUND_DARK = '#0d1224';
  let COLOR_CLOUD = '#ffffff';
  let COLOR_CLOUD_SHADE = '#dcecef';
  let COLOR_PIPE = '#2f8fbf';
  let COLOR_PIPE_LIGHT = '#8fdcf5';
  let COLOR_PIPE_DARK = '#1f6489';
  let COLOR_PIPE_OUTLINE = '#081c2c';
  const COLOR_TEXT = '#ffffff';
  const COLOR_TEXT_OUTLINE = '#000000';
  let COLOR_TITLE = '#ffd23f'; // warm yellow highlight for the title
  const COLOR_PANEL = 'rgba(0, 0, 0, 0.55)';
  const COLOR_PANEL_BORDER = '#ffffff';
  const FONT = '"Press Start 2P", "Courier New", monospace';
  const FONT_LOAD_SPEC = '16px "Press Start 2P"';
  const TEXT_OUTLINE_WIDTH = 6; // px; stroke is centred on the glyph edge, so about 3 px shows
  // Press Start 2P is about 1 em per character, so each string must satisfy chars * size < 480 minus margin.
  const FONT_SIZE_SCORE = 32; // px
  const FONT_SIZE_TITLE = 32; // px, "FLAPPY KIRO" = 352 px wide
  const FONT_SIZE_HINT = 16; // px, "OR CLICK TO START" = 272 px wide
  const FONT_SIZE_HINT_MAIN = 20; // px, "PRESS SPACE" = 220 px wide
  const FONT_SIZE_GAMEOVER = 28; // px, "GAME OVER" = 252 px wide
  const FONT_SIZE_RESULT = 18; // px
  const FONT_SIZE_RESTART = 14; // px, "SPACE OR CLICK" = 196 px wide
  const SCORE_Y = 60; // px
  const READY_TITLE_OFFSET_Y = -90; // px from canvas centre; title (centre y 230) sits above the Ghost top at 280
  const READY_HINT_MAIN_OFFSET_Y = 80; // px from canvas centre; hint (centre y 400) sits below the Ghost sprite, above the ground at 560
  const READY_HINT_SUB_OFFSET_Y = 116; // px from canvas centre; second hint line (centre y 436), same reason
  const GAMEOVER_TITLE_OFFSET_Y = -70; // px from canvas centre
  const GAMEOVER_SCORE_OFFSET_Y = -20; // px from canvas centre
  const GAMEOVER_BEST_OFFSET_Y = 15; // px from canvas centre
  const GAMEOVER_RESTART_OFFSET_Y = 65; // px from canvas centre
  const GAMEOVER_RESTART_LINE_GAP = 25; // px between the two restart hint lines
  const PANEL_WIDTH = 360; // px, fits inside the 480 px canvas with margin
  const PANEL_TOP_OFFSET = -110; // px from canvas centre
  const PANEL_HEIGHT = 235; // px
  const PANEL_BORDER_WIDTH = 4; // px

  // ---- Experimental tuning (visual/audio only; physics constants above are untouched) ----
  const STAR_COUNT = 40;
  const STAR_DRIFT_FRACTION = 0.05; // of PIPE_SPEED
  const PARTICLE_POOL = 120;
  const FLAP_ANIM_SECONDS = 0.18; // s of wing frames after a flap
  const SCORE_POP_SECONDS = 0.25; // s
  const MILESTONE_EVERY = 10; // Score step that plays the achievement sound and flashes the screen
  const FLASH_SECONDS = 0.35; // s
  const FLASH_MAX_ALPHA = 0.35;
  const PERF_REFRESH_FRAMES = 20; // frames between overlay text refreshes
  const FONT_SIZE_PERF = 11; // px
  const L = window.FlappyLogic; // pure helpers from logic.js (loaded first)
  const T = window.FlappyThemes;
  const FX = window.FlappyFx;
  const query = new URLSearchParams(window.location.search);
  const SKIN_NAMES = ['original', 'classic', 'shy', 'angry', 'pumpkin', 'cyber', 'retro'];
  const JUMP_NAMES = ['orig_jump', 'jump_a_blip', 'jump_b_flutter', 'jump_c_boing', 'jump_d_soft']; // must match JUMP_OPTIONS below
  const IG = window.FlappyInputGuard;
  // Saved choices. A URL parameter still wins for this page load, which keeps the test and showcase scripts working.
  const prefs = window.FlappyPrefs.createPrefs(window.localStorage, { theme: T.THEME_ORDER, skin: SKIN_NAMES, jump: JUMP_NAMES }, window.FlappyLeaderboard.sanitizeName);
  const audioParam = query.get('audio');
  const audioModeChoice = audioParam === 'legacy' || audioParam === 'webaudio' ? audioParam : prefs.get().audioMode;
  const GROUND_Y = CANVAS_HEIGHT - GROUND_HEIGHT;
  const GAP_OPTS = {
    canvasHeight: CANVAS_HEIGHT,
    groundHeight: GROUND_HEIGHT,
    gapEdgeMargin: GAP_EDGE_MARGIN,
    gapHeight: PIPE_GAP_HEIGHT,
    maxGapDelta: MAX_GAP_DELTA,
  };
  const PIPE_COLLISION_OPTS = {
    groundY: GROUND_Y,
    pipeWidth: PIPE_WIDTH,
    capHeight: PIPE_CAP_HEIGHT,
    capOverhang: PIPE_CAP_OVERHANG,
  };

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  ctx.imageSmoothingEnabled = false; // crisp pixel art

  // Created once at startup (not per frame); runs from the top of the sky down to the ground.
  let skyGradient = null;
  function buildSkyGradient() {
    skyGradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT - GROUND_HEIGHT);
    skyGradient.addColorStop(0, COLOR_SKY_TOP);
    skyGradient.addColorStop(1, COLOR_SKY_BOTTOM);
  }
  let themeName = 'midnight';
  let theme = T.getTheme(themeName);
  // Swaps palette colours only; the gradient is rebuilt once per change, never per frame.
  function applyTheme(name) {
    themeName = T.THEMES[name] ? name : 'midnight';
    theme = T.getTheme(themeName);
    COLOR_SKY_TOP = theme.skyTop; COLOR_SKY_BOTTOM = theme.skyBottom;
    COLOR_GROUND = theme.ground; COLOR_GROUND_TOP = theme.groundTop; COLOR_GROUND_DARK = theme.groundDark;
    COLOR_CLOUD = theme.cloud; COLOR_CLOUD_SHADE = theme.cloudShade;
    COLOR_PIPE = theme.pipe; COLOR_PIPE_LIGHT = theme.pipeLight; COLOR_PIPE_DARK = theme.pipeDark; COLOR_PIPE_OUTLINE = theme.pipeOutline;
    COLOR_TITLE = theme.title;
    buildSkyGradient();
  }
  applyTheme(query.get('theme') || prefs.get().theme);
  // Canvas text redraws every frame, so it picks up the font once loaded. Rejection is ignored.
  if (document.fonts) {
    document.fonts.load(FONT_LOAD_SPEC).catch(() => {});
  }

  let state = 'ready'; // 'ready' | 'playing' | 'gameover'
  let lastTimestamp = null;

  // ---- Audio: predecoded Web Audio buffers (default) or the original HTMLAudio approach (?audio=legacy) ----
  const perf = window.FlappyPerf.createPerfMonitor();
  const analytics = window.FlappyAnalytics.createAnalytics(window.localStorage);
  const leaderboard = window.FlappyLeaderboard.createLeaderboard(window.localStorage);
  const audio = window.FlappyAudio.createAudioEngine({
    mode: audioModeChoice,
    AudioContextCtor: window.AudioContext || window.webkitAudioContext,
    AudioCtor: window.Audio,
    fetchFn: (url) => window.fetch(url),
    now: () => performance.now(),
    storage: window.localStorage,
    perf,
  });
  const AUDIO_DIR = 'assets/exp/audio/';
  const JUMP_OPTIONS = [
    { value: 'orig_jump', label: 'Original', file: 'assets/jump.wav' },
    { value: 'jump_a_blip', label: 'Blip', file: AUDIO_DIR + 'jump_a_blip.wav' },
    { value: 'jump_b_flutter', label: 'Flutter', file: AUDIO_DIR + 'jump_b_flutter.wav' },
    { value: 'jump_c_boing', label: 'Boing', file: AUDIO_DIR + 'jump_c_boing.wav' },
    { value: 'jump_d_soft', label: 'Soft', file: AUDIO_DIR + 'jump_d_soft.wav' },
  ];
  const SOUND_FILES = { orig_game_over: 'assets/game_over.wav' };
  for (const o of JUMP_OPTIONS) SOUND_FILES[o.value] = o.file;
  for (const n of ['gameover_a_descend', 'score_a_ping', 'achievement_a_fanfare', 'music_arcade_loop']) SOUND_FILES[n] = AUDIO_DIR + n + '.wav';
  let jumpSoundName = query.get('jump') || prefs.get().jump;
  if (!SOUND_FILES[jumpSoundName]) jumpSoundName = 'jump_a_blip';
  audio.load(SOUND_FILES);
  const MUSIC_NAME = 'music_arcade_loop';
  // ---- Ghost ----
  const ghostImage = new Image();
  let ghostLoaded = false;
  let ghostSprite = null; // offscreen canvas at ghost.w x ghost.h, built once on load
  // Alternative Ghosts (experiments/assets/sprites). Loaded once at startup; they are 48x48 so they draw as-is.
  const SKIN_FLAP_FRAMES = { classic: true, cyber: true, retro: true };
  const skinImages = {}; // name -> { idle, flap1, flap2 } (Image objects)
  function loadSkinImage(file) {
    const img = new Image();
    img.src = 'assets/exp/sprites/' + file;
    return img;
  }
  for (const name of SKIN_NAMES) {
    if (name === 'original') continue;
    skinImages[name] = { idle: loadSkinImage('pb_ghost_' + name + '.png') };
    if (SKIN_FLAP_FRAMES[name]) {
      skinImages[name].flap1 = loadSkinImage('pb_ghost_' + name + '_flap1.png');
      skinImages[name].flap2 = loadSkinImage('pb_ghost_' + name + '_flap2.png');
    }
  }
  let skinName = SKIN_NAMES.indexOf(query.get('skin')) >= 0 ? query.get('skin') : prefs.get().skin;
  let flapAnimTimer = 0; // s left of the flap animation
  // One-time smooth downscale. Halving step by step avoids the aliasing of a single large reduction.
  // Allocates canvases on load only, never in the loop.
  function prescaleGhost(source, targetW, targetH) {
    let current = source;
    let w = source.naturalWidth;
    let h = source.naturalHeight;
    while (w > 2 * targetW) {
      w = Math.ceil(w / 2);
      h = Math.ceil(h / 2);
      current = drawScaled(current, w, h);
    }
    return drawScaled(current, targetW, targetH);
  }

  function drawScaled(source, w, h) {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const outCtx = out.getContext('2d');
    outCtx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in outCtx) outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(source, 0, 0, w, h);
    return out;
  }

  ghostImage.onload = () => {
    // Computed once: sprite height follows the image aspect ratio, hitbox is inset on all sides.
    ghost.h = Math.round(ghost.w * ghostImage.naturalHeight / ghostImage.naturalWidth);
    ghost.hitbox.h = ghost.h - 2 * HITBOX_MARGIN;
    ghostSprite = prescaleGhost(ghostImage, ghost.w, ghost.h);
    ghostLoaded = true;
  };
  ghostImage.src = 'assets/ghosty.png';

  const ghost = {
    x: GHOST_START_X,
    y: GHOST_START_Y,
    vy: 0, // px/s, positive is down
    w: GHOST_WIDTH,
    h: GHOST_WIDTH, // corrected from the sprite aspect ratio once loaded
    hitbox: { offsetX: HITBOX_MARGIN, offsetY: HITBOX_MARGIN, w: GHOST_WIDTH - 2 * HITBOX_MARGIN, h: GHOST_WIDTH - 2 * HITBOX_MARGIN },
  };

  function updateGhost(dt) {
    ghost.vy += GRAVITY * dt;
    ghost.y += ghost.vy * dt;
  }

  function flap() {
    ghost.vy = -FLAP_VELOCITY; // set, not add, so repeated flaps behave consistently
    perf.markFlap();
    analytics.recordJump();
    flapAnimTimer = FLAP_ANIM_SECONDS;
    emitFlapDust();
    audio.playSfx(jumpSoundName);
  }

  // ---- Pipe manager ----
  const pipes = []; // each: { x, gapY, gapH, passed }

  function spawnPipe() {
    const last = pipes.length > 0 ? pipes[pipes.length - 1] : null;
    pipes.push({
      x: CANVAS_WIDTH,
      gapY: Math.round(L.pickGapY(last ? last.gapY : null, GAP_OPTS)),
      gapH: PIPE_GAP_HEIGHT,
      passed: false,
    });
  }

  function updatePipes(dt) {
    for (let i = 0; i < pipes.length; i++) {
      pipes[i].x -= PIPE_SPEED * dt;
    }
    // Remove Pipes fully past the left edge (oldest are first).
    while (pipes.length > 0 && pipes[0].x + PIPE_WIDTH + PIPE_CAP_OVERHANG < 0) {
      pipes.shift();
    }
    // Spawn by distance travelled: when the newest Pipe is one spacing from the right edge.
    if (pipes.length === 0 || pipes[pipes.length - 1].x <= CANVAS_WIDTH - PIPE_SPACING) {
      spawnPipe();
    }
  }

  // ---- Cloud manager (decorative only: never part of collision or scoring) ----
  const clouds = []; // each: { x, y, w, h }

  const CLOUD_OPTS = {
    canvasWidth: CANVAS_WIDTH,
    minW: CLOUD_MIN_WIDTH,
    maxW: CLOUD_MAX_WIDTH,
    minH: CLOUD_MIN_HEIGHT,
    maxH: CLOUD_MAX_HEIGHT,
    minY: CLOUD_MIN_Y,
    maxY: CLOUD_MAX_Y,
    minGap: CLOUD_MIN_GAP,
    maxTries: CLOUD_MAX_TRIES,
    respawnOffset: CLOUD_RESPAWN_OFFSET,
  };

  // Re-places all Clouds across the screen. Called on load; reset() calls it too.
  // Existing Cloud objects are reused: fields are copied in, so reset adds no lasting objects.
  function randomize() {
    const placed = L.placeClouds(CLOUD_COUNT, CLOUD_OPTS);
    for (let i = 0; i < placed.length; i++) {
      if (i >= clouds.length) clouds.push(placed[i]);
      else Object.assign(clouds[i], placed[i]);
    }
  }

  function updateClouds(dt) {
    for (let i = 0; i < clouds.length; i++) {
      const cloud = clouds[i];
      cloud.x -= PIPE_SPEED * CLOUD_SPEED_FRACTION * dt;
      // Recycle once fully off the left edge: reappear just beyond the right edge, new y and size.
      if (cloud.x + cloud.w < 0) {
        L.recycleCloud(cloud, clouds, CLOUD_OPTS);
      }
    }
  }

  randomize();

  // ---- Scoring ----
  let score = 0; // Pipes passed this Round; reset() sets it to 0

  function updateScore() {
    const gained = L.scorePassedPipes(pipes, ghost.x, PIPE_WIDTH);
    if (gained > 0) {
      score += gained;
      onScore();
    }
  }

  // ---- Collision check (AABB) ----
  let best = 0; // highest Score this session, memory only

  // Hitbox in world coordinates, inset from the sprite bounds. Height is set on image load.
  // One reused object avoids a per-frame allocation; callers only read it.
  const ghostHitboxWorld = { x: 0, y: 0, w: 0, h: 0 };
  function getGhostHitbox() {
    const hb = ghost.hitbox;
    ghostHitboxWorld.x = ghost.x + hb.offsetX;
    ghostHitboxWorld.y = ghost.y + hb.offsetY;
    ghostHitboxWorld.w = hb.w;
    ghostHitboxWorld.h = hb.h;
    return ghostHitboxWorld;
  }

  function isColliding() {
    const box = getGhostHitbox();
    if (L.isOutOfBounds(box, GROUND_Y)) return true;
    for (let i = 0; i < pipes.length; i++) {
      if (L.isCollidingWithPipe(box, pipes[i], PIPE_COLLISION_OPTS)) return true;
    }
    return false;
  }

  // ---- Round control ----
  function endRound() {
    if (state === 'gameover') return; // runs once per round
    state = L.nextState(state, 'collision');
    if (score > best) best = score;
    audio.stopMusic();
    audio.playSfx('gameover_a_descend');
    emitCrashBurst();
    analytics.endRound(score);
    if (leaderboard.submit(playerName, score) > 0 && uiControls) uiControls.refresh();
    submitRemoteScore(score);
  }

  // Returns to 'ready' for a new Round. `best` is kept for the session.
  function reset() {
    pipes.length = 0;
    ghost.x = GHOST_START_X;
    ghost.y = GHOST_START_Y;
    ghost.vy = 0;
    score = 0;
    particles.clear();
    randomize();
    state = 'ready';
  }

  // ---- Input handler: dispatches by state in one place ----
  function handleInput() {
    const previous = state;
    state = L.nextState(state, 'input');
    if (previous === 'gameover') {
      reset(); // 'gameover' -> 'ready'; this input does not also flap
    } else {
      if (previous === 'ready') {
        audio.resume(); // browsers need a user gesture before audio can start
        audio.startMusic(MUSIC_NAME);
        analytics.startRound(themeName);
      }
      flap(); // 'ready' -> 'playing' also flaps
    }
  }

  // Menus: while a dialog is open the game is paused (nothing updates) and input is ignored. For a short grace
  // period after closing, input is ignored too, so the click or key that closed a dialog can never flap.
  let paused = false;
  let inputBlockedUntil = 0; // performance.now() ms
  function isInputIgnored() {
    return IG.shouldIgnoreInput({ paused, nowMs: performance.now(), blockedUntil: inputBlockedUntil });
  }
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space') return;
    if (IG.isInteractiveTarget(event.target)) return; // Space belongs to the focused button, select or field
    if (paused) return; // let the dialog scroll with Space instead of flapping
    event.preventDefault(); // stop page scroll
    if (event.repeat || isInputIgnored()) return;
    handleInput();
  });
  // pointerdown covers mouse, touch and pen with one event; preventDefault stops the duplicate emulated mouse events.
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    if (isInputIgnored()) return;
    handleInput();
  });

  // ---- Experimental effects state (never read by collision or scoring) ----
  const particles = FX.createParticles(PARTICLE_POOL);
  const stars = FX.createStars(STAR_COUNT, CANVAS_WIDTH, GROUND_Y);
  let animTime = 0; // s, runs in every state so stars twinkle and the Ghost bobs while waiting
  let scorePopAge = SCORE_POP_SECONDS; // >= duration means no pop is running
  let flashAlpha = 0;
  let playerName = prefs.get().name;
  let uiControls = null;
  let showPerf = query.get('perf') === '1' || prefs.get().showPerf;
  let perfText = '';
  let perfFrameCounter = 0;
  const remoteUrl = query.get('lb'); // optional mock backend, loopback only (see leaderboard.js)
  const DUST = { angleMin: Math.PI * 0.75, angleMax: Math.PI * 1.25, speedMin: 30, speedMax: 90, life: 0.4, size: 4 };
  const SPARK = { angleMin: -Math.PI, angleMax: 0, speedMin: 60, speedMax: 180, life: 0.6, size: 4 };
  const BURST = { angleMin: -Math.PI, angleMax: Math.PI, speedMin: 80, speedMax: 260, life: 0.8, size: 6 };
  function emitFlapDust() {
    DUST.color = theme.particle;
    particles.emit(ghost.x + 4, ghost.y + ghost.h - 6, 5, DUST);
  }
  function emitCrashBurst() {
    BURST.color = theme.title;
    particles.emit(ghost.x + ghost.w / 2, ghost.y + ghost.h / 2, 28, BURST);
  }
  function onScore() {
    scorePopAge = 0;
    SPARK.color = theme.title;
    particles.emit(ghost.x + ghost.w / 2, ghost.y, 10, SPARK);
    audio.playSfx('score_a_ping');
    if (score % MILESTONE_EVERY === 0) {
      flashAlpha = FLASH_MAX_ALPHA;
      audio.playSfx('achievement_a_fanfare');
    }
  }
  function submitRemoteScore(finalScore) {
    if (!remoteUrl || finalScore <= 0) return;
    window.FlappyLeaderboard.submitRemote(window.fetch.bind(window), remoteUrl, playerName, finalScore).catch(() => {});
  }
  // Runs every frame in every state. Draw functions only read what this changes.
  function updateEffects(dt) {
    animTime += dt;
    particles.update(dt);
    if (flapAnimTimer > 0) flapAnimTimer = Math.max(0, flapAnimTimer - dt);
    if (scorePopAge < SCORE_POP_SECONDS) scorePopAge += dt;
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - (FLASH_MAX_ALPHA / FLASH_SECONDS) * dt);
    if (state === 'playing') FX.scrollStars(stars, PIPE_SPEED * STAR_DRIFT_FRACTION * dt, CANVAS_WIDTH);
  }

  // ---- Update ----
  function update(dt) {
    // Ghost is held in place in 'ready' and frozen in 'gameover'.
    if (state === 'playing') {
      updateGhost(dt);
      updateClouds(dt);
      updatePipes(dt);
      updateScore();
      if (isColliding()) endRound();
    }
  }

  // ---- Rendering (reads state only) ----
  // Dark outline under a fill keeps text readable on both sky and panel.
  function drawText(text, x, y, size, color) {
    ctx.save();
    ctx.font = size + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = TEXT_OUTLINE_WIDTH;
    ctx.strokeStyle = COLOR_TEXT_OUTLINE;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color || COLOR_TEXT;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawPanel(cx, top) {
    const left = cx - PANEL_WIDTH / 2;
    ctx.save();
    ctx.fillStyle = COLOR_PANEL;
    ctx.fillRect(left, top, PANEL_WIDTH, PANEL_HEIGHT);
    ctx.strokeStyle = COLOR_PANEL_BORDER;
    ctx.lineWidth = PANEL_BORDER_WIDTH;
    ctx.strokeRect(
      left + PANEL_BORDER_WIDTH / 2, top + PANEL_BORDER_WIDTH / 2,
      PANEL_WIDTH - PANEL_BORDER_WIDTH, PANEL_HEIGHT - PANEL_BORDER_WIDTH
    );
    ctx.restore();
  }

  function drawStars() {
    ctx.fillStyle = theme.star;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      ctx.globalAlpha = FX.starAlpha(star, animTime);
      ctx.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }
  function drawBackground() {
    const groundY = CANVAS_HEIGHT - GROUND_HEIGHT;
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, groundY);
    drawStars();
    ctx.fillStyle = COLOR_GROUND;
    ctx.fillRect(0, groundY, CANVAS_WIDTH, GROUND_HEIGHT);
    ctx.fillStyle = COLOR_GROUND_TOP;
    ctx.fillRect(0, groundY, CANVAS_WIDTH, 16);
    ctx.fillStyle = COLOR_GROUND_DARK;
    for (let x = 0; x < CANVAS_WIDTH; x += 32) {
      ctx.fillRect(x, groundY + 16, 16, 8);
    }
  }

  // Blocky stacked-rectangle cloud: wide base, narrower top, light shade strip on the bottom.
  function drawClouds() {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const x = Math.round(c.x);
      const topH = Math.round(c.h / 2);
      ctx.fillStyle = COLOR_CLOUD;
      ctx.fillRect(x, c.y + topH, c.w, c.h - topH);
      ctx.fillRect(x + Math.round(c.w * 0.2), c.y, Math.round(c.w * 0.6), topH);
      ctx.fillStyle = COLOR_CLOUD_SHADE;
      ctx.fillRect(x, c.y + c.h - 6, c.w, 6);
    }
  }

  // One pipe body or cap: outline, base colour, light left strip, dark right strip.
  function drawPipeRect(x, y, w, h) {
    ctx.fillStyle = COLOR_PIPE_OUTLINE;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = COLOR_PIPE;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = COLOR_PIPE_LIGHT;
    ctx.fillRect(x + 4, y + 2, PIPE_EDGE, h - 4);
    ctx.fillStyle = COLOR_PIPE_DARK;
    ctx.fillRect(x + w - 2 - PIPE_EDGE, y + 2, PIPE_EDGE, h - 4);
  }

  function drawPipes() {
    const groundY = CANVAS_HEIGHT - GROUND_HEIGHT;
    const capW = PIPE_WIDTH + 2 * PIPE_CAP_OVERHANG;
    for (let i = 0; i < pipes.length; i++) {
      const pipe = pipes[i];
      const x = Math.round(pipe.x);
      const bottomY = pipe.gapY + pipe.gapH;
      // Top pipe: body then cap at the gap edge.
      drawPipeRect(x, 0, PIPE_WIDTH, pipe.gapY - PIPE_CAP_HEIGHT);
      drawPipeRect(x - PIPE_CAP_OVERHANG, pipe.gapY - PIPE_CAP_HEIGHT, capW, PIPE_CAP_HEIGHT);
      // Bottom pipe: cap at the gap edge then body down to the ground.
      drawPipeRect(x - PIPE_CAP_OVERHANG, bottomY, capW, PIPE_CAP_HEIGHT);
      drawPipeRect(x, bottomY + PIPE_CAP_HEIGHT, PIPE_WIDTH, groundY - bottomY - PIPE_CAP_HEIGHT);
    }
  }

  function currentGhostImage() {
    if (skinName === 'original') return ghostLoaded ? ghostSprite : null;
    const set = skinImages[skinName];
    let img = set.idle;
    if (set.flap1 && flapAnimTimer > 0) img = flapAnimTimer > FLAP_ANIM_SECONDS / 2 ? set.flap1 : set.flap2;
    return img.complete && img.naturalWidth > 0 ? img : null;
  }
  function drawGhost() {
    const img = currentGhostImage();
    if (!img) return; // first frame may precede image load
    const bob = state === 'ready' ? FX.ghostBob(animTime) : 0; // visual only; ghost.y and the Hitbox never move
    const cx = Math.round(ghost.x) + ghost.w / 2;
    const cy = Math.round(ghost.y + bob) + ghost.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(FX.ghostTilt(ghost.vy));
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }
  function drawParticles() {
    const items = particles.items;
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
  function drawFlash() {
    if (flashAlpha <= 0) return;
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.globalAlpha = 1;
  }
  function drawPerfOverlay() {
    if (!showPerf) return;
    if (perfFrameCounter % PERF_REFRESH_FRAMES === 0) {
      const r = perf.summary();
      perfText = r.frames > 0
        ? 'FPS ' + r.fps.toFixed(0) + '  AVG ' + r.overall.avgMs.toFixed(1) + 'ms  P95 ' + r.overall.p95Ms.toFixed(1) + '  MAX ' + r.overall.maxMs.toFixed(1)
        : 'FPS ...';
    }
    perfFrameCounter++;
    ctx.save();
    ctx.font = FONT_SIZE_PERF + 'px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, FONT_SIZE_PERF + 8);
    ctx.fillStyle = COLOR_TEXT;
    ctx.fillText(perfText, 4, 4);
    ctx.restore();
  }
  function drawOverlay() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;
    if (state === 'ready') {
      drawText('FLAPPY KIRO', cx, cy + READY_TITLE_OFFSET_Y, FONT_SIZE_TITLE, COLOR_TITLE);
      drawText('PRESS SPACE', cx, cy + READY_HINT_MAIN_OFFSET_Y, FONT_SIZE_HINT_MAIN);
      drawText('OR CLICK TO START', cx, cy + READY_HINT_SUB_OFFSET_Y, FONT_SIZE_HINT);
    } else if (state === 'gameover') {
      drawPanel(cx, cy + PANEL_TOP_OFFSET);
      drawText('GAME OVER', cx, cy + GAMEOVER_TITLE_OFFSET_Y, FONT_SIZE_GAMEOVER);
      drawText('SCORE ' + score, cx, cy + GAMEOVER_SCORE_OFFSET_Y, FONT_SIZE_RESULT);
      drawText('BEST ' + best, cx, cy + GAMEOVER_BEST_OFFSET_Y, FONT_SIZE_RESULT);
      drawText('SPACE OR CLICK', cx, cy + GAMEOVER_RESTART_OFFSET_Y, FONT_SIZE_RESTART);
      drawText('TO RESTART', cx, cy + GAMEOVER_RESTART_OFFSET_Y + GAMEOVER_RESTART_LINE_GAP, FONT_SIZE_RESTART);
    }
  }

  function drawScore() {
    if (state !== 'playing') return;
    const scale = FX.scorePopScale(scorePopAge, SCORE_POP_SECONDS);
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, SCORE_Y);
    ctx.scale(scale, scale);
    drawText(String(score), 0, 0, FONT_SIZE_SCORE);
    ctx.restore();
  }
  function draw() {
    drawBackground();
    // Draw order: background, clouds, pipes, ghost, then text.
    drawClouds();
    drawPipes();
    drawGhost();
    drawParticles();
    drawFlash();
    drawScore();
    drawOverlay();
    drawPerfOverlay();
  }

  // ---- Game loop ----
  function frame(now) {
    if (paused) { // a dialog is open: keep drawing the frozen scene, move nothing, record no frame time
      lastTimestamp = null; // so the first frame after resuming gets dt 0 instead of the whole pause
      draw();
      requestAnimationFrame(frame);
      return;
    }
    const dt = L.clampDt(now, lastTimestamp, MAX_DT);
    if (lastTimestamp !== null) perf.record(now - lastTimestamp); // raw frame time, before the dt clamp
    lastTimestamp = now;
    update(dt);
    updateEffects(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---- Experimental UI wiring and debug handle ----
  const api = {
    audio,
    themeOptions: T.THEME_ORDER.map((n) => ({ value: n, label: T.THEMES[n].label })),
    skinOptions: SKIN_NAMES.map((n) => ({ value: n, label: n })),
    jumpOptions: JUMP_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    bootAudioMode: audioModeChoice,
    current: {
      get theme() { return themeName; }, get skin() { return skinName; }, get jump() { return jumpSoundName; }, get name() { return playerName; },
      get showPerf() { return showPerf; }, get audioMode() { return prefs.get().audioMode === audioModeChoice || audioParam ? audioModeChoice : prefs.get().audioMode; },
    },
    setTheme(name) { applyTheme(name); prefs.set('theme', themeName); },
    setSkin(name) { if (SKIN_NAMES.indexOf(name) >= 0) { skinName = name; prefs.set('skin', name); } },
    setJump(name) { if (SOUND_FILES[name]) { jumpSoundName = name; prefs.set('jump', name); } },
    setName(raw) { playerName = window.FlappyLeaderboard.sanitizeName(raw); prefs.set('name', playerName); },
    setShowPerf(on) { showPerf = !!on; prefs.set('showPerf', showPerf); },
    setAudioMode(mode) { prefs.set('audioMode', mode); }, // read at startup, so it applies after a reload
    setPaused(on) {
      if (paused === !!on) return;
      paused = !!on;
      audio.setPaused(paused);
      if (!paused) inputBlockedUntil = performance.now() + IG.INPUT_GRACE_MS;
    },
    isPaused: () => paused,
    perfSummary: () => perf.summary(),
    analyticsSummary: () => analytics.summary(),
    leaderboardTop: (n) => leaderboard.top(n || 5),
  };
  uiControls = window.FlappyUi.bind(api);
  window.__fk = { perf, analytics, leaderboard, audio, getState: () => state, getScore: () => score, api,
    // Read-only copy for the automated browser bot (experiments/tools); the game never calls it.
    snapshot: () => ({ state, score, best, ghost: { x: ghost.x, y: ghost.y, vy: ghost.vy, w: ghost.w, h: ghost.h }, pipes: pipes.map((p) => ({ x: p.x, gapY: p.gapY, gapH: p.gapH })), pipeWidth: PIPE_WIDTH }) };
  analytics.startSession();
  requestAnimationFrame(frame);
})();
