#!/usr/bin/env python3
"""Procedural retro audio generator (stdlib only, deterministic). Run: python3 gen_audio.py"""
import math, os, random, wave, struct

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "audio")
SR = 44100
TAU = 2 * math.pi

def sq(p, duty=0.5): return 1.0 if (p % 1.0) < duty else -1.0
def tri(p): p %= 1.0; return 4 * p - 1 if p < 0.5 else 3 - 4 * p
def saw(p): return 2 * (p % 1.0) - 1
def sine(p): return math.sin(TAU * p)

def sweep(dur, f0, f1, wave_fn, sr=SR, curve=1.0, vib=0.0, vibf=0.0):
    """Frequency sweep with phase accumulation; returns raw samples."""
    n = int(dur * sr); ph = 0.0; out = []
    for i in range(n):
        t = i / max(1, n - 1)
        f = f0 + (f1 - f0) * (t ** curve)
        if vib: f *= 1 + vib * math.sin(TAU * vibf * i / sr)
        ph += f / sr
        out.append(wave_fn(ph))
    return out

def env(x, attack=0.005, decay=3.0, sr=SR):
    n = len(x)
    return [v * min(1.0, i / max(1, attack * sr)) * math.exp(-decay * i / n) for i, v in enumerate(x)]

def note(freq, dur, wave_fn, sr=SR, decay=3.0, vol=1.0, attack=0.003):
    n = int(dur * sr); ph = 0.0; out = []
    for i in range(n):
        ph += freq / sr
        a = min(1.0, i / (attack * sr)) * math.exp(-decay * i / n)
        out.append(wave_fn(ph) * a * vol)
    return out

def seq(notes, sr=SR, **kw):
    out = []
    for f, d in notes:
        out += note(f, d, sr=sr, **kw) if f else [0.0] * int(d * sr)
    return out

def mix(*tracks):
    n = max(len(t) for t in tracks); out = [0.0] * n
    for t in tracks:
        for i, v in enumerate(t): out[i] += v
    return out

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

def finish(x, peak, sr, fade=0.005):
    m = max(abs(v) for v in x) or 1.0
    x = [v * peak / m for v in x]
    f = int(fade * sr)
    for i in range(min(f, len(x))):
        g = i / f; x[i] *= g; x[-1 - i] *= g
    return x

def write(name, x, sr):
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(b"".join(struct.pack("<h", max(-32767, min(32767, int(round(v * 32767))))) for v in x))

def sfx(rng):
    S = {}
    S["jump_a_blip.wav"] = env(sweep(0.12, 380, 900, lambda p: sq(p, 0.25)), decay=2.5)
    S["jump_b_flutter.wav"] = env(sweep(0.18, 520, 620, tri, vib=0.12, vibf=28), decay=2.5)
    S["jump_c_boing.wav"] = env(mix(sweep(0.25, 200, 700, sine, curve=0.5, vib=0.08, vibf=18),
                                    [0.3 * v for v in sweep(0.25, 400, 1400, sq, curve=0.5, vib=0.08, vibf=18)]), decay=3.0)
    n = int(0.10 * SR); tone = sweep(0.10, 300, 450, sine)
    S["jump_d_soft.wav"] = env([0.6 * rng.uniform(-1, 1) + 0.6 * tone[i] for i in range(n)], attack=0.01, decay=4.0)
    # game over
    S["gameover_a_descend.wav"] = seq([(hz(m), 0.2) for m in (67, 64, 60, 55)], wave_fn=lambda p: sq(p, 0.5), decay=1.2)
    saw_b = sweep(0.6, 110, 40, saw, curve=2.0)
    S["gameover_b_buzz.wav"] = env([v * (0.7 + 0.3 * sq(i * 30 / SR)) for i, v in enumerate(saw_b)], decay=1.5)
    S["gameover_c_sad.wav"] = seq([(hz(m), 0.2) for m in (69, 72, 76, 72, 69, 64)] + [(hz(57), 0.0)], wave_fn=tri, decay=1.5)
    arp = []
    for k, m in enumerate((69, 72, 76, 81, 76, 72)):
        arp += [0.0] * 0 + note(hz(m), 0.45, tri, decay=3.0, vol=0.8 ** k)
        arp = arp[:int(0.17 * SR * (k + 1))] if False else arp
    # build gameover_c with overlapping notes
    out = [0.0] * int(1.2 * SR)
    for k, m in enumerate((69, 72, 76, 72, 69, 64)):
        nt = note(hz(m), 0.5, tri, decay=3.5, vol=1.0 - 0.13 * k)
        o = int(k * 0.17 * SR)
        for i, v in enumerate(nt):
            if o + i < len(out): out[o + i] += v
    S["gameover_c_sad.wav"] = out
    # score
    S["score_a_ping.wav"] = seq([(hz(84), 0.05), (hz(91), 0.10)], wave_fn=lambda p: sq(p, 0.25), decay=2.0)
    S["score_b_coin.wav"] = seq([(hz(83), 0.06), (hz(88), 0.14)], wave_fn=lambda p: sq(p, 0.5), decay=2.5)
    # achievement
    S["achievement_a_fanfare.wav"] = seq([(hz(m), d) for m, d in ((60, .1), (64, .1), (67, .1), (72, .1), (76, .1), (79, .4))],
                                         wave_fn=lambda p: sq(p, 0.25), decay=1.0)
    out = [0.0] * int(0.7 * SR)
    for k in range(9):
        m = rng.choice((88, 91, 95, 100)); nt = note(hz(m), 0.18, sine, decay=5.0, vol=1 - 0.07 * k)
        o = int(k * 0.06 * SR)
        for i, v in enumerate(nt):
            if o + i < len(out): out[o + i] += v
    S["achievement_b_sparkle.wav"] = out
    return S

# ---------- music ----------
MSR = 22050

def render_music(bpm, bars, prog, melody_rules, rng, lead_vol, drums, seed_tag):
    spb = 60.0 / bpm
    total = int(round(bars * 4 * spb * MSR))
    buf = [0.0] * total
    def put(nt, start):
        s = int(start * MSR)
        for i, v in enumerate(nt):
            j = s + i
            if j < total: buf[j] += v
            else: buf[j - total] += v  # tail wraps onto start for seamless loop
    for b in range(bars):
        root, third, fifth = prog[(b // 1) % len(prog)]
        t0 = b * 4 * spb
        # bass: triangle, root/fifth eighths
        for e in range(8):
            m = root - 24 + (7 if e % 4 == 3 else 0)
            put(note(hz(m), spb * 0.5 * 0.9, tri, sr=MSR, decay=0.8, vol=0.9), t0 + e * spb * 0.5)
        # lead: 8 eighth slots, picked from chord tones/scale, phrase repeats every 4 bars
        r = random.Random(seed_tag + (b % 4) * 7 + (0 if b % 8 < 4 else 1))
        chord = [root + 12, third + 12, fifth + 12, root + 24]
        last = chord[1]
        for e in range(8):
            if r.random() < melody_rules["rest"]: continue
            m = r.choice(chord) if e % 2 == 0 else last + r.choice((-2, -1, 1, 2))
            m = min(max(m, 62 + 12 - 12), 84)
            last = m
            put(note(hz(m), spb * 0.5 * melody_rules["len"], lambda p: sq(p, 0.25), sr=MSR, decay=1.5, vol=lead_vol), t0 + e * spb * 0.5)
        if drums:
            for beat in range(4):
                tt = t0 + beat * spb
                if beat % 2 == 0:  # kick: sine drop
                    put(env(sweep(0.12, 150, 45, sine, sr=MSR), sr=MSR, decay=4.0), tt)
                if beat % 2 == 1:  # snare-ish noise
                    put(env([rng.uniform(-1, 1) * 0.5 for _ in range(int(0.09 * MSR))], sr=MSR, decay=5.0), tt)
            for e in range(8):  # hi-hat
                put(env([rng.uniform(-1, 1) * 0.18 for _ in range(int(0.03 * MSR))], sr=MSR, decay=6.0), t0 + e * spb * 0.5)
    return buf

def music():
    rng = random.Random(1234)
    # Am - F - C - G as (root, third, fifth) MIDI
    prog = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
    main = render_music(130, 16, prog, {"rest": 0.15, "len": 0.8}, rng, 0.45, True, 100)
    menu = render_music(84, 8, prog, {"rest": 0.35, "len": 1.0}, rng, 0.35, False, 900)
    return main, menu

def loop_finish(x, peak):
    m = max(abs(v) for v in x); x = [v * peak / m for v in x]
    f = int(0.004 * MSR)  # <=5 ms zero-crossing fade at both ends
    for i in range(f):
        g = i / f; x[i] *= g; x[-1 - i] *= g
    return x

def main():
    os.makedirs(OUT, exist_ok=True)
    rng = random.Random(42)
    for name, x in sfx(rng).items():
        write(name, finish(x, 0.7, SR), SR)
    main_m, menu_m = music()
    write("music_arcade_loop.wav", loop_finish(main_m, 0.5), MSR)
    write("music_menu_loop.wav", loop_finish(menu_m, 0.4), MSR)
    print("generated into", os.path.normpath(OUT))

if __name__ == "__main__":
    main()
