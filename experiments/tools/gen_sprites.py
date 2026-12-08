#!/usr/bin/env python3
"""Step B (stdlib only): PNG decode/encode, alpha compositing, previews, validation, manifest.
All sprite art in this run came from pixelbolt (pb_*), so no proc_* art was needed; this tool
only builds previews + manifest. Procedural fallback art would be written as proc_*.png."""
import os, struct, zlib, json, glob
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SP = os.path.join(BASE, 'assets', 'sprites'); PV = os.path.join(BASE, 'previews')
os.makedirs(PV, exist_ok=True)

def read_png(path):
    d = open(path, 'rb').read()
    assert d[:8] == b'\x89PNG\r\n\x1a\n', path
    i = 8; idat = b''; plte = None; trns = None
    while i < len(d):
        n, t = struct.unpack('>I4s', d[i:i+8]); c = d[i+8:i+8+n]; i += 12 + n
        if t == b'IHDR': w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', c)
        elif t == b'PLTE': plte = c
        elif t == b'tRNS': trns = c
        elif t == b'IDAT': idat += c
    assert bd == 8 and il == 0 and ct in (0, 2, 3, 4, 6), (path, bd, ct, il)
    ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct]; raw = zlib.decompress(idat); st = w * ch
    out = bytearray(); prev = bytearray(st); p = 0
    for _ in range(h):
        f = raw[p]; row = bytearray(raw[p+1:p+1+st]); p += 1 + st
        for x in range(st):
            a = row[x-ch] if x >= ch else 0; b = prev[x]; c2 = prev[x-ch] if x >= ch else 0
            if f == 1: row[x] = (row[x] + a) & 255
            elif f == 2: row[x] = (row[x] + b) & 255
            elif f == 3: row[x] = (row[x] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c2), abs(a - c2), abs(a + b - 2 * c2)
                row[x] = (row[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c2)) & 255
        out += row; prev = row
    px = bytearray(w * h * 4)
    for k in range(w * h):
        s = k * ch
        if ct == 6: r = out[s:s+4]
        elif ct == 2: r = bytes(out[s:s+3]) + b'\xff'
        elif ct == 0: r = bytes([out[s]] * 3) + b'\xff'
        elif ct == 4: r = bytes([out[s]] * 3) + bytes([out[s+1]])
        else:
            i2 = out[s]; r = plte[i2*3:i2*3+3] + bytes([trns[i2] if trns and i2 < len(trns) else 255])
        px[k*4:k*4+4] = r
    return w, h, px

def write_png(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y*w*4:(y+1)*w*4]) for y in range(h))
    def ck(t, c): return struct.pack('>I', len(c)) + t + c + struct.pack('>I', zlib.crc32(t + c) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ck(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + ck(b'IDAT', zlib.compress(raw, 9)) + ck(b'IEND', b''))

def canvas(w, h, col=(0, 0, 0, 255)): return w, h, bytearray(bytes(col) * (w * h))

def blit(dst, img, x0, y0, scale=1):
    dw, dh, dp = dst; sw, sh, sp = img
    for sy in range(sh):
        for sx in range(sw):
            s = (sy * sw + sx) * 4; a = sp[s+3]
            if a == 0: continue
            for oy in range(scale):
                for ox in range(scale):
                    x = x0 + sx * scale + ox; y = y0 + sy * scale + oy
                    if 0 <= x < dw and 0 <= y < dh:
                        d = (y * dw + x) * 4
                        for c in range(3): dp[d+c] = (sp[s+c] * a + dp[d+c] * (255 - a)) // 255
                        dp[d+3] = 255

def load(n): return read_png(os.path.join(SP, n))

# contact sheet
names = sorted(os.path.basename(f) for f in glob.glob(os.path.join(SP, 'pb_ghost_*.png')))
cols = 5; cell = 48 * 4 + 16; rows = (len(names) + cols - 1) // cols
sheet = canvas(cols * cell + 16, rows * cell + 16, (24, 24, 36, 255))
for i, n in enumerate(names):
    blit(sheet, load(n), 16 + (i % cols) * cell, 16 + (i // cols) * cell, 4)
write_png(os.path.join(PV, 'sprites_contact_sheet.png'), *sheet)

# theme previews (1x, 480x640)
ghost_for = {'midnight': 'classic', 'sunset': 'pumpkin', 'cyberpunk': 'cyber', 'retro': 'retro'}
for t, g in ghost_for.items():
    c = load('pb_bg_%s.png' % t); c = (c[0], c[1], bytearray(c[2]))
    pipe = load('pb_pipe_%s.png' % t); cl = load('pb_cloud_%s.png' % t)
    blit(c, cl, 40, 90); blit(c, cl, 300, 200)
    for px_, gy in ((260, 330), (260 + 240, 200)):
        gap_top, gap_bot = gy - 90, gy + 90
        # top pipe: body then cap at bottom edge (flip cap by drawing body up to cap)
        for y in range(0, gap_top - 24, 64):
            blit(c, (72, 64, bytearray(pipe[2][72*24*4:])), px_, y)
        blit(c, (72, 24, bytearray(pipe[2][:72*24*4])), px_, gap_top - 24)
        blit(c, (72, 24, bytearray(pipe[2][:72*24*4])), px_, gap_bot)
        for y in range(gap_bot + 24, 560, 64):
            blit(c, (72, 64, bytearray(pipe[2][72*24*4:])), px_, y)
    # redraw ground over pipe overflow
    bg = load('pb_bg_%s.png' % t)
    for y in range(560, 640):
        c[2][y*480*4:(y+1)*480*4] = bg[2][y*480*4:(y+1)*480*4]
    blit(c, load('pb_ghost_%s.png' % g), 100, 280)
    write_png(os.path.join(PV, 'theme_%s_preview.png' % t), *c)

# validate + manifest
man = []
for f in sorted(glob.glob(os.path.join(SP, '*.png'))):
    w, h, _ = read_png(f); d = open(f, 'rb').read(33)
    assert struct.unpack('>II', d[16:24]) == (w, h)
    n = os.path.basename(f)
    man.append({'file': n, 'width': w, 'height': h, 'source': 'pixelbolt' if n.startswith('pb_') else 'procedural', 'license': 'original, generated locally, CC0'})
for f in sorted(glob.glob(os.path.join(PV, '*.png'))): read_png(f)
json.dump(man, open(os.path.join(SP, 'manifest.json'), 'w'), indent=1)
print(len(man), 'sprites validated; previews ok')
