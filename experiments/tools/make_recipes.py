#!/usr/bin/env python3
"""Writes pixelbolt JSON recipes (stdlib only). Palette hexes come from app/themes.js."""
import json, os, re, math
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'experiments', 'assets', 'sprites', 'recipes')
src = open(os.path.join(ROOT, 'app', 'themes.js')).read()
THEMES = {}
for m in re.finditer(r'(\w+): \{\s*label:(.*?)\n    \},', src, re.S):
    THEMES[m.group(1)] = dict(re.findall(r"(\w+): '(#[0-9a-fA-F]{6})'", m.group(2)))
assert set(THEMES) == {'midnight', 'sunset', 'cyberpunk', 'retro'}, THEMES.keys()

def save(name, w, h, palette, ops):
    r = {"version": 1, "name": name, "width": w, "height": h, "palette": palette,
         "frames": [{"name": "main", "ops": ops}], "animations": {}}
    json.dump(r, open(os.path.join(OUT, name + '.json'), 'w'), indent=1)

def mix(a, b, t):
    pa = [int(a[i:i+2], 16) for i in (1, 3, 5)]; pb = [int(b[i:i+2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(pa, pb))

# ---------- ghosts ----------
def body_mask(wave=0):
    s = set()
    for y in range(6, 44):
        for x in range(6, 42):
            if y <= 20:
                inside = ((x - 23.5) / 16.5) ** 2 + ((y - 21) / 15) ** 2 <= 1
            else:
                inside = 8 <= x <= 39
                bottom = 38 + (3 if ((x + wave) // 4) % 2 == 0 else 0)
                inside = inside and y <= bottom
            if inside: s.add((x, y))
    return s

def wing(state):
    # state: 'mid' | 'up' | 'down'; wing sits on the back (left) side
    base_y = {'up': 14, 'mid': 22, 'down': 28}[state]
    d = {'up': -1, 'mid': 0, 'down': 1}[state]
    pts = set()
    for i in range(10):
        for j in range(4 + (0 if i < 8 else -2)):
            pts.add((7 - i + 0, base_y + d * i + j))
    return {(x, y) for x, y in pts if x >= 0}

def ghost(variant, wingstate='mid', wave=0):
    K = 'k'
    body = body_mask(wave)
    w = wing(wingstate)
    hat = set()
    if variant == 'pumpkin':
        for y in range(0, 10):
            for x in range(10, 38):
                if ((x - 24) / 13) ** 2 + ((y - 8) / 6.5) ** 2 <= 1: hat.add((x, y))
        for y in range(0, 4):
            for x in range(23, 27): hat.add((x, y))
    allm = body | w | hat
    g = {}
    for p in allm: g[p] = 'w'
    for p in w - body: g[p] = 'v'            # wing colour
    for (x, y) in body:
        if x >= 34 or y >= 36: g[(x, y)] = 's'
    for (x, y) in body:
        if 12 <= x <= 14 and 14 <= y <= 18 or (x, y) in {(15, 12), (16, 12), (17, 11)}: g[(x, y)] = 'h'
    # right-hand nub (arm)
    for p in [(40, 27), (41, 27), (42, 27), (40, 28), (41, 28), (42, 28), (41, 29), (42, 29)]:
        g[p] = 'w' ; allm.add(p)
    if variant == 'pumpkin':
        for p in hat:
            g[p] = 'o' if p[1] >= 3 else 'o'
        for p in [(x, y) for (x, y) in hat if y < 4 and 23 <= x < 27]: g[p] = 'g'
        for p in [(x, y) for (x, y) in hat if x in (16, 24, 32) and y >= 4]: g[p] = 'p'
    # outline
    for (x, y) in list(allm):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in allm and 0 <= q[0] < 48 and 0 <= q[1] < 48: g[q] = K
    def rect(x0, y0, x1, y1, c):
        for yy in range(y0, y1 + 1):
            for xx in range(x0, x1 + 1): g[(xx, yy)] = c
    # eyes (facing right)
    if variant in ('classic', 'pumpkin', 'retro'):
        rect(27, 16, 29, 20, 'e'); rect(34, 16, 36, 20, 'e')
        g[(27, 16)] = 'x'; g[(34, 16)] = 'x'
    elif variant == 'shy':
        for xx in (27, 28, 29, 34, 35, 36): g[(xx, 19)] = 'e'
        for xx in (27, 29, 34, 36): g[(xx, 18)] = 'e'
        rect(25, 22, 28, 23, 'b'); rect(35, 22, 38, 23, 'b')
        rect(31, 25, 32, 25, 'e')
    elif variant == 'angry':
        rect(27, 17, 29, 20, 'r'); rect(34, 17, 36, 20, 'r')
        for i in range(5):
            g[(25 + i, 13 + i // 2 + (0))] = 'e'
            g[(38 - i, 13 + i // 2)] = 'e'
        for xx in range(29, 35): g[(xx, 27)] = 'e'
        for xx in (29, 34): g[(xx, 28)] = 'e'
    elif variant == 'cyber':
        rect(24, 15, 39, 21, 'V')            # visor
        rect(24, 15, 39, 15, 'W')
        rect(27, 17, 29, 19, 'X'); rect(34, 17, 36, 19, 'X')
        for yy in range(26, 30): g[(30, yy)] = 'N'
        for xx in range(12, 20): g[(xx, 30)] = 'N'
    if variant == 'retro':
        pass
    rows = []
    for y in range(48):
        rows.append(''.join(g.get((x, y), '.') for x in range(48)))
    return rows

GHOST_PAL = {
 'classic': dict(k='#1b1b2f', w='#ffffff', s='#dcecef', h='#ffffff', v='#eaf6f8', e='#1b1b2f', x='#ffffff'),
 'shy': dict(k='#3b2340', w='#ffffff', s='#f1dbe8', h='#ffffff', v='#fbeaf3', e='#3b2340', b='#ff8fb1', x='#ffffff'),
 'angry': dict(k='#2a0808', w='#ffd0d0', s='#e08a8a', h='#fff0f0', v='#f0aaaa', e='#2a0808', r='#e01e1e', x='#ff8080'),
 'pumpkin': dict(k='#2a1508', w='#ffffff', s='#dcecef', h='#ffffff', v='#eaf6f8', e='#1b1b2f', x='#ffffff',
                 o='#f28c1e', p='#b85a0c', g='#3fa34d'),
 'cyber': dict(k='#00e5ff', w='#2a0f5a', s='#14052e', h='#7a3cff', v='#4b1fb0', e='#00e5ff', V='#0a0014',
               W='#ff2bd6', X='#00e5ff', N='#ff2bd6', x='#ffffff'),
 'retro': dict(k='#0f380f', w='#9bbc0f', s='#306230', h='#e0f8d0', v='#8bac0f', e='#0f380f', x='#9bbc0f'),
}
for v, pal in GHOST_PAL.items():
    save('ghost_' + v, 48, 48, pal, [{"op": "grid", "x": 0, "y": 0, "rows": ghost(v)}])
for v in ('classic', 'cyber', 'retro'):
    save('ghost_%s_flap1' % v, 48, 48, GHOST_PAL[v], [{"op": "grid", "x": 0, "y": 0, "rows": ghost(v, 'up', 0)}])
    save('ghost_%s_flap2' % v, 48, 48, GHOST_PAL[v], [{"op": "grid", "x": 0, "y": 0, "rows": ghost(v, 'down', 4)}])

# ---------- backgrounds ----------
def rect(x, y, w, h, c): return {"op": "rect", "x": x, "y": y, "w": w, "h": h, "color": c, "filled": True}
def px(x, y, c): return {"op": "pixel", "x": x, "y": y, "color": c}

def lcg(seed):
    s = [seed]
    def r():
        s[0] = (s[0] * 1103515245 + 12345) & 0x7fffffff
        return s[0] / 0x7fffffff
    return r

def background(name, t):
    ops = []
    band = 8
    for y in range(0, 560, band):
        ops.append(rect(0, y, 480, band, mix(t['skyTop'], t['skyBottom'], (y + band / 2) / 560)))
    rnd = lcg(hash(name) & 0xffff or 7)
    if name == 'midnight':
        for _ in range(45):
            x, y = int(rnd() * 118) * 4, int(rnd() * 100) * 4
            ops.append(rect(x, y, 4, 4, t['star']))
            if rnd() < .2: ops += [rect(x - 4, y, 4, 4, '#8fdcf5'), rect(x + 4, y, 4, 4, '#8fdcf5'), rect(x, y - 4, 4, 4, '#8fdcf5'), rect(x, y + 4, 4, 4, '#8fdcf5')]
        for y in range(0, 14):  # moon, blocky disc with crescent bite
            for x in range(0, 14):
                d = (x - 6.5) ** 2 + (y - 6.5) ** 2
                if d <= 42 and ((x - 9) ** 2 + (y - 5) ** 2 > 30):
                    ops.append(rect(340 + x * 4, 60 + y * 4, 4, 4, '#f4f1d0'))
    elif name == 'sunset':
        for y in range(0, 20):
            for x in range(0, 40):
                if (x - 19.5) ** 2 + (y - 19.5) ** 2 <= 380 and y <= 19 and 336 + y * 4 < 560:
                    ops.append(rect(160 + x * 4, 336 + y * 4, 4, 4, '#ffd23f' if y > 6 else '#fff1a8'))
        for i in range(8):  # dithered bands near horizon
            y = 480 + i * 8
            for x in range(0, 480, 8):
                if (x // 8 + i) % 2 == 0: ops.append(rect(x, y, 4, 4, mix(t['skyBottom'], '#ffd23f', .35)))
        for _ in range(25):
            x, y = int(rnd() * 120) * 4, int(rnd() * 40) * 4
            ops.append(rect(x, y, 4, 4, t['star']))
    elif name == 'cyberpunk':
        r2 = lcg(5)
        x = 0
        for layer, (col, hmin, hmax) in enumerate([('#1c0a3a', 160, 300), ('#0c0420', 100, 240)]):
            x = 0 if layer == 0 else 24
            while x < 480:
                w = 4 * (6 + int(r2() * 8)); h = 4 * (hmin // 4 + int(r2() * ((hmax - hmin) // 4)))
                ops.append(rect(x, 560 - h, w, h, col))
                if layer == 1:
                    for wy in range(560 - h + 12, 556, 16):
                        for wx in range(x + 8, x + w - 8, 12):
                            if r2() < .35: ops.append(rect(wx, wy, 4, 6, '#00e5ff' if r2() < .5 else '#ff2bd6'))
                x += w + 8
        for _ in range(30):
            ops.append(rect(int(rnd() * 120) * 4, int(rnd() * 50) * 4, 4, 4, t['star']))
    else:  # retro dither
        for i in range(10):
            y = 220 + i * 28
            for x in range(0, 480, 8):
                for yy in range(0, 8, 4):
                    if ((x // 8) + (yy // 4) + i) % 2 == 0: ops.append(rect(x, y + yy, 4, 4, '#8bac0f' if i % 2 else '#9bbc0f'))
        for bx, bw, bh in [(0, 160, 60), (120, 200, 90), (300, 180, 50)]:
            ops.append(rect(bx, 560 - bh, bw, bh, '#306230'))
        for x in range(60, 480, 140): ops.append(rect(x, 80, 40, 12, t['cloud']))
    # ground
    ops += [rect(0, 560, 480, 80, t['ground']), rect(0, 560, 480, 8, t['groundTop']), rect(0, 568, 480, 4, t['groundDark'])]
    for x in range(0, 480, 24):
        ops.append(rect(x, 584 + ((x // 24) % 3) * 12, 12, 4, t['groundDark']))
        ops.append(rect(x + 12, 608, 8, 4, t['groundTop'] if name != 'retro' else t['groundDark']))
    save('bg_' + name, 480, 640, {}, ops)

# ---------- pipes ----------
def pipe(name, t):
    P, L, D, O = t['pipe'], t['pipeLight'], t['pipeDark'], t['pipeOutline']
    ops = [rect(4, 24, 64, 64, O), rect(6, 24, 60, 64, P), rect(10, 24, 8, 64, L), rect(14, 24, 4, 64, mix(P, L, .5)),
           rect(50, 24, 14, 64, D),
           rect(0, 0, 72, 24, O), rect(2, 2, 68, 20, P), rect(6, 2, 10, 20, L), rect(16, 2, 4, 20, mix(P, L, .5)),
           rect(52, 2, 18, 20, D)]
    save('pipe_' + name, 72, 88, {}, ops)

# ---------- clouds ----------
def cloud(name, t):
    ops = []
    def blob(x0, y0, w, h):
        # stacked rows -> blocky puff
        rows = []
        for j in range(h // 4):
            inset = [3, 1, 0, 0, 1][min(j, 4)] if h // 4 <= 5 else 0
            frac = (j + .5) / (h // 4)
            half = int((w // 8) * (0.55 + 0.45 * math.sin(min(1, frac * 1.6) * math.pi / 2 + 0.0)) )
            rows.append(half)
        cx = x0 + w // 2
        for j, half in enumerate(rows):
            half4 = max(1, half) * 4
            ops.append(rect(cx - half4, y0 + j * 4, half4 * 2, 4, t['cloud']))
        ops.append(rect(cx - rows[-1] * 4, y0 + h - 4, rows[-1] * 8, 4, t['cloudShade']))
    blob(0, 24, 32, 16)     # small
    blob(36, 12, 40, 28)    # medium
    blob(80, 4, 48, 36)     # large
    save('cloud_' + name, 128, 40, {}, ops)

for n, t in THEMES.items():
    background(n, t); pipe(n, t); cloud(n, t)

# ---------- extras ----------
star = ["................",".......kk.......","......kyyk......","......kyyk......",".....kyyyyk.....","kkkkkkyyyyykkkkk","kyyyyyyyyyyyyyyk",".kyyyyyyyyyyyyk.","..kyyyyyyyyyyk..","...kyyyyyyyyk...","...kyyyyyyyyk...","..kyyyyykyyyyk..","..kyyykk.kkyyk..",".kyyyk.....kyyk.","kkkkk.......kkkk","................"]
star = [r.replace('y', 'y') for r in star]
save('collectible_star', 16, 16, {'k': '#6b3d00', 'y': '#ffd23f'}, [{"op": "grid", "x": 0, "y": 0, "rows": star},
     px(7, 6, '#fff1a8'), px(8, 6, '#fff1a8'), px(7, 7, '#fff1a8')])
# star authored 16x16 and enlarged x4 by the recipe itself -> 64x64
r = json.load(open(os.path.join(OUT, 'collectible_star.json')))
r['width'] = r['height'] = 64
r['frames'][0]['ops'] = [{"op": "grid", "x": 0, "y": 0, "rows": star, "scale": 4},
                        rect(28, 24, 8, 4, '#fff1a8'), rect(28, 28, 4, 4, '#fff1a8')]
json.dump(r, open(os.path.join(OUT, 'collectible_star.json'), 'w'), indent=1)
heart = ["................","..kkkk....kkkk..",".krrrrk..krrrrk.","krrwwrrkkrrrrrrk","krrwrrrrrrrrrrrk","krrrrrrrrrrrrrrk","krrrrrrrrrrrrrrk",".krrrrrrrrrrrrk.","..krrrrrrrrrrk..","...krrrrrrrrk...","....krrrrrrk....",".....krrrrk.....","......krrk......",".......kk.......","................","................"]
save('icon_heart', 16, 16, {'k': '#3a0614', 'r': '#e8294b', 'w': '#ffb3c1'}, [{"op": "grid", "x": 0, "y": 0, "rows": heart}])
spark = ["...ww...","...ww...","..wyyw..","wwyyyyww","wwyyyyww","..wyyw..","...ww...","...ww..."]
spark = ["...yy...","...yy...","..yyyy..","yyyyyyyy","yyyyyyyy","..yyyy..","...yy...","...yy..."]
save('particle_spark', 8, 8, {'y': '#ffd23f', 'w': '#ffffff'}, [{"op": "grid", "x": 0, "y": 0, "rows": spark}, rect(3, 3, 2, 2, '#ffffff')])
dust = ["........","........","..dd....",".dddd.d.",".ddddd..","..dd....","......d.","........"]
save('particle_dust', 8, 8, {'d': '#c9c4b8'}, [{"op": "grid", "x": 0, "y": 0, "rows": dust}])
print('recipes:', len(os.listdir(OUT)))
