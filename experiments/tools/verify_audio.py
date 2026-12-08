#!/usr/bin/env python3
"""Measure WAVs, write manifest.json, waveform PNG and listening notes (stdlib only)."""
import json, os, struct, wave, zlib
HERE = os.path.dirname(os.path.abspath(__file__))
AUD = os.path.join(HERE, "..", "assets", "audio")
PRE = os.path.join(HERE, "..", "previews")
DESC = {
 "jump_a_blip.wav": "Square (25% duty) sweep 380->900 Hz, quick decay; classic upward blip.",
 "jump_b_flutter.wav": "Triangle ~520-620 Hz with 28 Hz vibrato; soft wobble.",
 "jump_c_boing.wav": "Sine plus quieter square, pitch bending up with slow vibrato; springy boing.",
 "jump_d_soft.wav": "White noise mixed with a short sine glide; breathy puff.",
 "gameover_a_descend.wav": "Four descending square notes (G4,E4,C4,G3), 0.2 s each.",
 "gameover_b_buzz.wav": "Sawtooth falling 110->40 Hz with 30 Hz amplitude chop; low buzz and drop.",
 "gameover_c_sad.wav": "Overlapping triangle A-minor arpeggio (A4 C5 E5 C5 A4 E4) fading out.",
 "score_a_ping.wav": "Two square notes C6 then G6; short ping.",
 "score_b_coin.wav": "Two square notes B5 then E6, second longer; coin-like.",
 "achievement_a_fanfare.wav": "Rising C-major arpeggio C4 E4 G4 C5 E5 then held G5, square 25% duty.",
 "achievement_b_sparkle.wav": "Nine overlapping high sine twinkles (E6-E7), random pitches, seeded.",
 "music_arcade_loop.wav": "130 bpm, 16 bars, Am-F-C-G; square lead, triangle bass, kick/snare/hi-hat noise.",
 "music_menu_loop.wav": "84 bpm, 8 bars, same chords; sparser softer lead, triangle bass, no drums.",
}
def read(p):
    with wave.open(p) as w:
        n = w.getnframes(); sr = w.getframerate(); ch = w.getnchannels()
        s = struct.unpack("<%dh" % (n * ch), w.readframes(n))
    return s, sr, ch
def png(path, W, H, rows):
    raw = b"".join(b"\x00" + bytes(r) for r in rows)
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 0, 0, 0, 0))
                           + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
def main():
    files = sorted(f for f in os.listdir(AUD) if f.endswith(".wav"))
    man = []; data = {}
    for f in files:
        s, sr, ch = read(os.path.join(AUD, f)); data[f] = s
        pk = max(abs(v) for v in s); rms = (sum(v * v for v in s) / len(s)) ** 0.5
        man.append({"file": f, "duration_s": round(len(s) / ch / sr, 3), "sample_rate": sr, "channels": ch,
            "peak": round(pk / 32768, 4), "rms": round(rms / 32768, 4),
            "clipped_samples": sum(1 for v in s if abs(v) >= 32767),
            "first_sample": abs(s[0]) / 32768, "last_sample": abs(s[-1]) / 32768,
            "kind": "music" if f.startswith("music") else "sfx", "description": DESC.get(f, ""),
            "source": "procedural synthesis (experiments/tools/gen_audio.py)",
            "license": "original, generated locally, CC0"})
    json.dump(man, open(os.path.join(AUD, "manifest.json"), "w"), indent=2)
    W, RH = 1000, 60; H = RH * len(files); rows = [[18] * W for _ in range(H)]
    for r, f in enumerate(files):
        s = data[f]; n = len(s); mid = r * RH + RH // 2
        for x in range(W):
            seg = s[x * n // W:max(x * n // W + 1, (x + 1) * n // W)]
            hi = int(max(seg) / 32768 * 27); lo = int(min(seg) / 32768 * 27)
            for y in range(mid - hi, mid - lo + 1): rows[y][x] = 255
        for x in range(W): rows[r * RH][x] = 60
    os.makedirs(PRE, exist_ok=True); png(os.path.join(PRE, "audio_waveforms.png"), W, H, rows)
    L = ["# Audio listening notes", "", "**Honest caveat:** nobody listened to these. Descriptions come from the synthesis design (gen_audio.py) plus measured metrics, not from hearing them. Subjective quality is unverified.", "",
         "| file | dur s | rate | peak | rms | clipped | first/last | design |", "|---|---|---|---|---|---|---|---|"]
    for m in man:
        L.append(f"| {m['file']} | {m['duration_s']} | {m['sample_rate']} | {m['peak']} | {m['rms']} | {m['clipped_samples']} | {m['first_sample']:.5f}/{m['last_sample']:.5f} | {m['description']} |")
    L += ["", "Waveform plot: audio_waveforms.png (rows in alphabetical file order).",
          "Loops: ends fall on bar boundaries, note tails wrap onto the start, 4 ms fades at both ends. A seam click is unlikely but unheard.",
          "Jump sounds are all under 0.3 s for per-flap use."]
    open(os.path.join(PRE, "audio_listening_notes.md"), "w").write("\n".join(L) + "\n")
    for m in man: print(m["file"], m["duration_s"], m["sample_rate"], m["peak"], m["rms"], m["clipped_samples"], m["first_sample"], m["last_sample"])
main()
