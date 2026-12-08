# Flappy Kiro experiments

This is an isolated experimental copy of Flappy Kiro, made from the published project at commit `440b515`. It has its own Git repository on branch `experimental`, created without a remote. During the session a remote named `origin` (`https://github.com/LayanRabba/flappy-kiro-experimental.git`) appeared in `.git/config`; I did not add it, and I never fetched from or pushed to it (no `refs/remotes` exist). Nothing in this copy was pushed, deployed or published. Remove it with `git remote remove origin` if it is unwanted. The AWS stack and the original project folder were not modified.

Everything below was run on the workshop VM on 2026-12-08. "Measured" means a number a tool printed during this work. "Not verified" means I could not check it.

## How to run it

```bash
python3 -m http.server 8083 --bind 127.0.0.1      # from the repo root; 8081 is used by the original project, 8080 by the IDE
# open http://127.0.0.1:8083/app/index.html
node experiments/tools/mock-leaderboard-server.js 8082   # optional local leaderboard backend
node --test                                              # 122 tests
```

Query parameters: `?theme=midnight|sunset|cyberpunk|retro`, `?skin=original|classic|shy|angry|pumpkin|cyber|retro`, `?jump=orig_jump|jump_a_blip|jump_b_flutter|jump_c_boing|jump_d_soft`, `?audio=legacy`, `?perf=1`, `?lb=http://127.0.0.1:8082`. The page has a compact toolbar (Settings, Scores, Stats) under the game. See "Arcade UI" below. The full analytics dashboard is `app/dashboard.html`.

Showcase page with every image and a player for every sound: `experiments/showcase.html` (serve from the repo root, open `/experiments/showcase.html`).

## Arcade UI

The loose control bar and the side leaderboard were replaced by a compact toolbar with three buttons (SETTINGS, SCORES, STATS) and retro pixel-style dialogs. Screenshots: `experiments/previews/ui/` (desktop, phone portrait and landscape, all four themes).

- **Settings dialog**, in three sections. *Audio*: sound effects switch and volume, music switch and volume, jump sound. *Appearance*: theme, character, leaderboard initials. *Performance*: FPS overlay switch, audio engine (Web Audio or classic HTMLAudio, applied after a reload, with a Reload button) and the last measured frame statistics. Every earlier control is kept: 4 themes, 7 characters, 5 jump sounds, both volumes.
- **Scores and Stats dialogs**: the top 10 and a compact summary with a score histogram and a link to the full dashboard.
- **Closing**: Escape, the X button, DONE, or a click on the dark backdrop. With no dialog open, Escape opens Settings (the usual pause key).
- **Pause**: opening any dialog freezes the game (nothing updates, no frame time is recorded) and suspends sound. Closing resumes it, and the first frame after resuming gets dt 0, so nothing jumps.
- **No accidental jumps**: Space and clicks on any control, button or dialog belong to that control and never reach the game. The dialog itself takes focus when it opens (not its first button), so Space or Enter right after opening presses nothing. After a dialog closes, game input is ignored for 200 ms. Closing blurs the focused control instead of returning focus to the toolbar button, otherwise the next Space would reopen Settings instead of flapping.
- **Saved preferences**: theme, character, jump sound, initials, FPS overlay and audio engine are saved in `localStorage` key `fk.prefs.v1`; volume and mute stay in `fk.audio.v1`. Each value is validated on load, so tampered storage falls back to defaults. A URL parameter such as `?theme=` still wins for that page load.
- **Responsive**: the game scales to the window and keeps its 3:4 shape, the toolbar matches its width, and dialogs become full-screen sheets below 560 px with touch targets of at least 44 px on the toolbar. Input uses `pointerdown`, which covers mouse, touch and pen. Dialog colours follow the active theme.
- **Unchanged**: physics, collision, pipe gaps and difficulty. A test compares every numeric constant in `game.js` with the published version (`440b515`).

Limits: touch was simulated with `PointerEvent(pointerType: 'touch')` in a desktop browser, not on a phone. Safari and Firefox were not checked. The Performance section's frame statistics only show data after at least one round.

## Results by experiment

| # | Experiment | Status | Main files | Verification | Limits |
|---|---|---|---|---|---|
| 1 | Sprite generation | Done, procedural-recipe tool, not an AI model | `experiments/assets/sprites/` (28 PNGs, 28 recipes, `manifest.json`), `experiments/previews/sprites_contact_sheet.png`, `theme_*_preview.png` | `tests/assets.test.js` checks every PNG header against the manifest | See limits below |
| 2 | Audio generation | Done, local synthesis | `experiments/assets/audio/` (13 WAVs, `manifest.json`), `experiments/tools/gen_audio.py`, `app/audio-engine.js` | Metrics in the manifest, `tests/assets.test.js`, 9 engine tests, browser checks | Nobody listened to the sounds |
| 3 | Visual effects | Done | `app/fx.js`, `app/themes.js`, `app/game.js` | 6 unit tests, 12 theme screenshots | Visual quality judged from screenshots only |
| 4 | Analytics | Done, local only | `app/analytics.js`, `app/dashboard.html`, `app/dashboard.js` | 6 unit tests, 4 browser checks | No analytics MCP used (see below) |
| 5 | Leaderboard | Done, local plus loopback mock backend | `app/leaderboard.js`, `experiments/tools/mock-leaderboard-server.js` | 7 + 5 unit tests, 4 browser checks | Mock backend is in-memory and has no authentication |
| 6 | Performance | Done, measured | `app/perf.js`, `experiments/reports/perf_results.json`, `tests/perf-budget.test.js`, `.kiro/hooks/perf-budget-check.json` | 5 + 7 unit tests, one 20 s run per condition | Headless browser, no real audio device |
| 7 | Kiro features | Partly done | `.kiro/agents/`, `.kiro/skills/flappy-kiro-experiments/`, `.kiro/settings/mcp.json` | Kiro CLI lists the 2 JSON agents and the pixelbolt server | IDE checkpoint UI not testable here |
| 8 | Testing | Done | `tests/` (122 tests), `experiments/tools/e2e_browser.js`, `experiments/tools/ui_browser.js`, `experiments/reports/*_results.json` | 122 of 122 unit tests, 28 of 28 end-to-end checks, 52 of 52 UI checks | See "Not verified" |
| 9 | Documentation | Done | this file, `experiments/showcase.html`, README section | Showcase page loads 48 images, 0 broken, 13 players | |
| 10 | Backup | See the final report | `experiments/tools/make_backup.sh` | Script verifies the ZIP | |

## Experiment 1: sprites

**Tools.** I looked for sprite and image MCP servers on npm. The image-generation servers I found (`imageforge-mcp`, `@pixfaro/mcp`, `@juanmicrosoft/image-gen-mcp`, `@image-mcp/cli`) are described as front ends to paid or credentialed image services, so I did not install them. `pixelbolt` 0.23.0 (MIT, zero dependencies, no install scripts, local only, single maintainer, first published October 2026) turns JSON recipes into PNGs. It is not an AI image generator and it is not widely established, so treat it as a low-risk tool, not a "reputable" one.

**What was used.**
- A sub-agent ran the pixelbolt **CLI** with `npx pixelbolt@0.23.0 render` from a temp folder, so nothing was installed into the project. Every asset came from pixelbolt recipes. The stdlib Python fallback (`experiments/tools/gen_sprites.py`) only decodes, composites previews, validates and writes the manifest. No `proc_` sprites exist.
- I separately started the pixelbolt **MCP server** over stdio (`experiments/tools/pixelbolt_mcp_probe.js`). It answered `initialize` (server `pixelbolt` 0.23.0, protocol 2025-03-26) and listed 8 tools: `pixel_help`, `pixel_validate`, `pixel_inspect`, `pixel_patch`, `pixel_render`, `pixel_compile`, `pixel_scene`, `pixel_import`. It is registered in `.kiro/settings/mcp.json` and `kiro-cli mcp list` shows it. This session did not call its tools through Kiro, because the MCP list is read when a session starts.

**Assets.** 6 Ghost variants (classic, shy, angry, pumpkin, cyber, retro) at 48x48, 2-frame flap animations for classic, cyber and retro, 4 backgrounds at 480x640, 4 pipes, 4 cloud sheets, a star collectible, a heart icon and 2 particle sprites. Colours match `app/themes.js`. Licence: original work generated locally, released as CC0 by me (no third-party art was used).

**Limits.**
- The wing on the Ghost's back side draws as a thin diagonal stick, not a proper wing.
- Clouds are plain stacked blocks.
- In the running game the pipes, clouds and background are still drawn from rectangles with theme colours. The generated backgrounds, pipes and clouds are showcase assets and were not wired into the game.
- I looked at the contact sheet and the sunset preview, plus the theme screenshots. I did not open every PNG.
- The retro Ghost uses four greens plus a highlight, not a strict 4-shade palette.

## Experiment 2: audio

**Tools.** I found `@reaatech/media-pipeline-mcp-audio-gen` (text-to-speech, transcription and music through providers). I did not install it, because provider access needs credentials. All audio was written by `experiments/tools/gen_audio.py` (Python standard library, seeded, deterministic). This is **local synthesis, not MCP generation**.

**Files** (all 16-bit mono WAV, zero clipped samples, listed with measurements in `experiments/assets/audio/manifest.json`):

| Group | Files | Measured length | Peak |
|---|---|---|---|
| Jump | `jump_a_blip`, `jump_b_flutter`, `jump_c_boing`, `jump_d_soft` | 0.12, 0.18, 0.25, 0.10 s | 0.6965 to 0.7 |
| Game over | `gameover_a_descend`, `gameover_b_buzz`, `gameover_c_sad` | 0.8, 0.6, 1.2 s | 0.7 |
| Score | `score_a_ping`, `score_b_coin` | 0.15, 0.2 s | 0.7 |
| Achievement | `achievement_a_fanfare`, `achievement_b_sparkle` | 0.9, 0.7 s | 0.7 |
| Music | `music_arcade_loop` (130 bpm, 16 bars, Am-F-C-G, 22.05 kHz), `music_menu_loop` (84 bpm, no drums) | 29.54 s, 22.86 s | 0.5, 0.4 |

The game uses `jump_a_blip` by default (selectable), `gameover_a_descend`, `score_a_ping`, `achievement_a_fanfare` (every 10 points) and `music_arcade_loop`. The other files are unused alternatives and are kept. Licence: original, generated locally, CC0.

**Engine** (`app/audio-engine.js`). Two back ends behind one interface. `webaudio` fetches and decodes every file once at startup and starts a new `AudioBufferSourceNode` per play. `legacy` is the original approach (one `Audio` element, `currentTime = 0`, `play()`). Controls: SFX and music mute, SFX and music volume, jump sound choice. Settings persist in `localStorage` under `fk.audio.v1`. Music starts on the first input (a browser requirement) and stops at game over.

**Limits.** I cannot listen. The sound descriptions come from the synthesis design and the measured numbers. The melodies are seeded random picks from chord tones and may sound plain. Whether the loop point is audibly clean is not verified (first and last samples are 0).

## Experiment 3: effects and themes

Stars that twinkle and drift, a bobbing Ghost while waiting, Ghost tilt from vertical speed, flap dust, score sparks, a crash burst, a score "pop" animation and a screen flash every 10 points. All effect state lives in `app/fx.js` (a fixed pool of 120 particles, so nothing is allocated during play). Four themes: midnight (the original colours), orange sunset, neon cyberpunk and retro handheld. Screenshots of ready, playing and game over for each theme are in `experiments/previews/theme_<theme>_<state>.png`.

Visual effects never touch collision or scoring: the bob and tilt are applied when drawing only, and `ghost.y` and the Hitbox are unchanged.

## Experiment 4: analytics

I searched npm for analytics MCP servers. The results (`@amplitude/mcp-analytics`, `@posthog/mcp`, `@pipeworx/mcp-plausible` and similar) are SDKs or connectors for hosted analytics services that need an account and send data off the machine. I did not use them, to follow the "no external transmission" rule.

`app/analytics.js` is a local prototype. It stores, in `localStorage` key `fk.analytics.v1`, only: an 8-character random session id, a start time, and per round the score, jump count, duration and theme name. A unit test checks that the stored data contains no other keys, and another checks that the module source contains no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `navigator.` use. A browser check confirms the dashboard loads nothing from outside the local server. `app/dashboard.html` shows sessions, rounds, best and average score, jumps per second, round length, a score histogram and the last rounds, with an export button and a delete-all button.

## Experiment 5: leaderboard

`app/leaderboard.js` keeps a top 10 in `localStorage` (`fk.leaderboard.v1`). Names are three characters from A-Z and 0-9 only. Scores must be positive integers up to 100000. Loading cleans tampered storage.

The mock backend (`experiments/tools/mock-leaderboard-server.js`) listens on 127.0.0.1, keeps scores in memory and re-validates everything it receives. It limits the body to 1 KB, allows 30 posts per minute per address, and returns CORS headers only to loopback origins. The game posts to it only when the page URL has `?lb=<loopback url>`; any other host is refused in code (tested).

**A real production backend** would need, at minimum:
- API Gateway plus Lambda (or a small container) in front of DynamoDB, with a partition key per game and a sort key of score and time. A global secondary index per day or week gives rolling boards.
- Server-side score validation. A browser can send any number, so a client-submitted score proves nothing. The server should receive a signed record of the round (seed, input timestamps) and replay it with the same physics, or at least reject scores that are impossible for the elapsed time (for example, at 1.5 s per pipe).
- Authentication (Cognito or an anonymous signed token), rate limiting and bot protection (AWS WAF), and an abuse report path.
- An origin allow-list, request size limits, and privacy rules for names (a profanity filter and a deletion route).
- Pay-per-request DynamoDB and a free-tier-sized Lambda keep the cost near zero at workshop scale, but none of it was created here.

## Experiment 6: performance

**Monitor.** `app/perf.js` records raw frame time on every frame (before the dt clamp), tags the first frame after each flap, and reports average, p50, p95, p99, max and the number of frames over 25 ms. It also records the time of each audio play call. Press the PERF button or use `?perf=1` for the overlay. The browser debug handle is `window.__fk.perf.summary()`.

**Measurement** (`experiments/tools/perf_compare.js`, results in `experiments/reports/perf_results.json`). The numbers below come from a rerun after the arcade UI work; the first run gave the same picture. Headless Chromium through Playwright MCP, 20 s per condition, one real keyboard press every 350 ms (57 presses each), one injected `requestAnimationFrame` sampler identical for all three conditions, the same `jump.wav` in all three.

| Condition | Frames | Average frame | p95 | Max | Frames over 25 ms | Frames right after a jump: average / max | Audio call: average / max |
|---|---|---|---|---|---|---|---|
| Original published game (HTMLAudio) | 1205 | 16.67 ms | 16.7 | 16.8 | 0 | 16.66 / 16.8 ms | not instrumented |
| Experimental, `?audio=legacy` | 1205 | 16.67 ms | 16.7 | 16.8 | 0 | 16.67 / 16.8 ms | 0.11 / 0.3 ms |
| Experimental, Web Audio | 1204 | 16.67 ms | 16.7 | 16.8 | 0 | 16.66 / 16.7 ms | 0.042 / 0.2 ms |

**Findings.**
- All three ran at a steady 60 fps with no frame over 25 ms, including the frames right after a jump. The experimental build, which draws more (stars, particles, tilt), cost no measurable frame time in this environment.
- The Web Audio play call was about three times cheaper than the HTMLAudio call (0.042 ms against 0.11 ms on average). Both are far below one frame (16.7 ms), so neither can explain a visible hitch by itself here.
- **The jump stutter was not reproduced.** From these numbers the game code is not the cause. Code review of the loop (one `requestAnimationFrame`, no timers, no per-frame allocation) agrees.
- **Caveats.** Audio went to a null sink, so real sound-device start-up latency, the most likely real-world cause of an occasional hitch on a first or idle play, was not exercised. The browser rounds timers to about 0.1 ms. There was one run per condition and no confidence interval. This environment (headless Chromium, local server) is not the remote, streamed browser where the stutter was reported.
- **Is a fix needed?** No evidence says so. The Web Audio engine is available as a low-cost mitigation if the real device shows stalls.

**Automated checks.** `tests/perf-budget.test.js` asserts: one `requestAnimationFrame` loop and no `setInterval` or `setTimeout`; no `new Image` or `new Audio` in the frame path; average frame time at most 20 ms; no frames over 25 ms after a jump; audio call at most 2 ms; Web Audio no costlier than legacy. The hook `.kiro/hooks/perf-budget-check.json` runs this file when a JS file under `app/` is saved. The budget tests read the saved results file, so they do not re-measure; rerun `perf_compare.js` after render-path changes.

## Experiment 7: Kiro features

| Item | Result |
|---|---|
| AWS MCP server (`aws-mcp`) | Read-only investigation. `~/.kiro/logs/*/mcp.log` shows four startup failures, `Failed to connect ... Connection closed`, within 2 s of launch, at 17:17, 20:06, 20:37 and 23:05 on 2026-12-07. The three later sessions I checked (23:54, 23:58 and 00:39) connected and listed their tools, and this session's call succeeded. I called `aws___list_regions` (read-only) and it returned 37 regions. The proxy (`uvx mcp-proxy-for-aws-cli`) exited right after launch in the failed sessions. The log does not say why, so the root cause is **not determined**; no AWS resource was touched. |
| Playwright MCP | Used for all browser work. It can only read and write inside `/kiro-express` (its allowed root), so scripts and screenshots were staged in `/kiro-express/.playwright-mcp/exp/` and copied out. That folder is untracked and is deleted at the end. |
| pixelbolt MCP | See Experiment 1. |
| Sub-agents | Two `general-task-execution` sub-agents ran in parallel: one built the sprites, one synthesised the audio. Their results were checked afterwards (manifest tests, and a visual look at the contact sheet, the sunset preview and two in-game screenshots). |
| Custom agents | `sprite-artist`, `audio-designer`, `perf-auditor`, `release-packager` (IDE Markdown format, with write denies on `app/`, `tests/`, `infra/`) and `perf-auditor-cli`, `asset-generator-cli` (JSON, Kiro CLI format). `kiro-cli agent list` shows the two JSON agents. It does **not** list the Markdown agents, so the Markdown ones are IDE-only and were not exercised. |
| Skill | `.kiro/skills/flappy-kiro-experiments/SKILL.md` (how to run, test, regenerate and pack). The existing `flappy-kiro-qa` skill was not run. |
| Powers | The `aws-infrastructure-as-code` power is installed. It is for CloudFormation and CDK, which this offline work did not need, so I did not use it. |
| Hooks | Added `perf-budget-check.json`. The existing hooks are unchanged. Hook triggering on file save is an IDE feature and was not exercised from here. |
| Checkpointing | The IDE checkpoint and restore feature is a UI feature I cannot drive. I tested the same idea with Git on disposable files: committed a file, tagged it, changed it and added another, restored the tagged state (the old content came back and the extra file was gone), then deleted the files. **Mistake:** I ended that trial with `git reset --hard`, which also reverted my uncommitted edits to three tracked files (`game.js`, `index.html`, `style.css`) in the experimental copy only. I rebuilt them from saved patch scripts and the original, reran all tests and the 26 browser checks (all pass), and committed straight after. Untracked files and the original project were not affected. Lesson: commit before any restore test. |
| Kiro CLI | `kiro-cli` 3.8.2. Used `agent list` and `mcp list` to confirm discovery of the workspace agents and MCP config. `kiro-cli chat` was not run. |

## Experiment 8: testing

| Check | Result |
|---|---|
| Original unit tests | 40, all still pass and unchanged (the constants-drift test confirms the physics constants in `game.js` are untouched) |
| New unit tests | 82 added (themes 4, fx 6, perf 5, analytics 6, leaderboard 7, audio engine 12, mock server 5, perf budget 7, assets 6, prefs 6, input guard 6, UI structure 12). Total **122 of 122 pass** |
| Browser UI | 52 of 52 pass in `experiments/tools/ui_browser.js` (desktop 1280x800, phone 390x844 and 844x390): pause freezes the ghost, pipes and score; Space inside a dialog never flaps; Tab stays inside; Escape, X, DONE and backdrop close; 200 ms input grace; saved preferences restored after a reload; corrupted storage falls back; all 4 themes, 7 characters and 5 jump sounds present; no horizontal scroll; 44 px toolbar targets; full-screen phone dialog; a touch pointer starts the game. Two earlier runs failed: focus started on the X button so Space closed the dialog (fixed by focusing the dialog itself), and a size check measured mid-animation (script now waits) |
| Browser end-to-end | 28 of 28 pass in `experiments/tools/e2e_browser.js`: starting by mouse click, flapping by Space, no page scroll, music start and stop, game over and restart, mute and volume controls, focus release, analytics counts, leaderboard, mock backend delivery, no network post without `?lb=`, dashboard, no external requests, no console error or warning, no failed or 4xx and 5xx request |
| Theme screenshots | 12 in-game captures plus 15 UI captures in `experiments/previews/ui/`, no console problems |
| Earlier failed browser runs | Run 1: the dashboard had no favicon link, so the browser logged a 404 (fixed). Run 2: a check assumed an empty mock backend (made idempotent). The final runs are clean. |
| Not verified | Real touch devices; real audio output and how any sound or loop point actually sounds; touch input (out of scope); the real remote browser and CloudFront; Safari and Firefox; the `perf-budget-check` hook firing in the IDE; the Markdown agents; `kiro-cli chat` workflows; the visual look of every generated PNG |

## Differences from the original

| | Original (published) | Experimental |
|---|---|---|
| Physics, collision, scoring, pipes | As specified | Identical. No numeric constant changed (tested) |
| Look | One midnight theme, rectangles, one sprite | 4 themes, 7 Ghost skins, stars, particles, tilt, bobbing, score pop, arcade toolbar and dialogs |
| Audio | 2 files, one `Audio` element each | 15 files, Web Audio engine, music, controls, selectable jump sound |
| Extras | None | Analytics and dashboard, leaderboard, mock backend, perf monitor, pause and saved preferences |
| Dependencies | None in `app/` | None in `app/`. `pixelbolt` ran through `npx` from a temp folder, not installed |
| Tests | 40 | 122 |

The experimental build deliberately goes beyond the project steering (which says "no features beyond the spec"). It is a separate copy, and the steering and specs were left untouched. It serves on port 8083 because 8081 is held by the original project's server.

## Failed or skipped

- Image, audio and analytics MCP servers that need accounts or API keys: not installed (see experiments 1, 2 and 4).
- Pixelbolt tools through Kiro's own MCP session: not called, only through the CLI and a raw stdio probe.
- Direct transfer to a Windows computer: not available (see the final report).
- Generated backgrounds, pipes and clouds in the game: not wired in.

## Licences and sources

All sprites and sounds were generated locally by me from code in `experiments/tools/` and `experiments/assets/sprites/recipes/`. They are original and dedicated to the public domain (CC0). `pixelbolt` is MIT licensed and is not redistributed in this repository. The Press Start 2P font loads from Google Fonts at runtime (SIL OFL), as in the original. The original `ghosty.png` and `jump.wav` and `game_over.wav` come from the original project.
