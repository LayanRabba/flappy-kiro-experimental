---
name: flappy-kiro-experiments
description: Run, test and regenerate the experimental Flappy Kiro build (themes, Web Audio, particles, analytics, leaderboard, perf monitor). Use when verifying the experimental copy, regenerating assets, measuring frame times, or preparing its backup.
compatibility: Node.js 18+, python3, Playwright MCP for browser checks.
---
# Flappy Kiro experiments
Work only in `/home/participant/flappy-kiro-experimental`. The published project in `/kiro-express` is read-only for this work.
1. Unit tests: `node --test` from the repo root (122 tests, no packages).
2. Serve: `python3 -m http.server 8083 --bind 127.0.0.1` (8081 belongs to the original project, 8080 to the IDE). Optional mock backend: `node experiments/tools/mock-leaderboard-server.js 8082`.
3. Browser checks with Playwright MCP `browser_run_code_unsafe`. It only reads files under `/kiro-express`, so copy `experiments/tools/*.js` to `/kiro-express/.playwright-mcp/exp/` first, and delete that folder afterwards:
   - `browser_showcase.js` theme screenshots, `e2e_browser.js` 28 end-to-end checks, `ui_browser.js` 52 checks for the settings dialogs and phone layout, `perf_compare.js` frame times (needs the original server on 8081).
4. Regenerate assets: `python3 experiments/tools/gen_audio.py`, `python3 experiments/tools/make_recipes.py` then the pixelbolt render steps in `experiments/reports/sprites_pixelbolt_log.md`. After copying new files into `app/assets/exp/`, `tests/assets.test.js` must pass.
5. Backup: `bash experiments/tools/make_backup.sh`.
Query parameters: `?theme=midnight|sunset|cyberpunk|retro`, `?skin=original|classic|shy|angry|pumpkin|cyber|retro`, `?jump=orig_jump|jump_a_blip|...`, `?audio=legacy`, `?perf=1`, `?lb=http://127.0.0.1:8082`.
