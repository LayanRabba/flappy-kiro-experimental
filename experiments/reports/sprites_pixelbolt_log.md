# pixelbolt log
- Version: pixelbolt 0.23.0 (`npx --yes pixelbolt@0.23.0`, run from /tmp/pb; nothing installed in the project).
- Learned: `pixelbolt help quickstart|schema`, recipe = JSON (palette, frames[].ops: grid/rect/pixel).
- Recipes: `python3 experiments/tools/make_recipes.py` writes 28 recipes to assets/sprites/recipes/ (colours parsed from app/themes.js).
- Validate: `npx pixelbolt@0.23.0 validate recipes/*.json` (all ok; bg_cyberpunk warns about intentional clipping of buildings past x=480).
- Render each: `npx pixelbolt@0.23.0 render recipes/<n>.json --out /tmp/pbout/<n>`; copied `frames/main.png` to assets/sprites/pb_<n>.png.
  (render refuses an existing out dir; ghost_classic was rendered twice, the 2nd run failed harmlessly.)
- Result: all 28 assets came from pixelbolt. No proc_ art was needed.
- tools/gen_sprites.py (stdlib only): PNG decode, alpha compositing, contact sheet, theme previews, validation, manifest.json.
- Problems: the wing on ghosts renders as a thin diagonal stick, not a proper wing (cosmetic, could be redrawn). Clouds are simple stacked blocks.
