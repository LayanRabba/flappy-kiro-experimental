# Audio listening notes

**Honest caveat:** nobody listened to these. Descriptions come from the synthesis design (gen_audio.py) plus measured metrics, not from hearing them. Subjective quality is unverified.

| file | dur s | rate | peak | rms | clipped | first/last | design |
|---|---|---|---|---|---|---|---|
| achievement_a_fanfare.wav | 0.9 | 44100 | 0.7 | 0.4555 | 0 | 0.00000/0.00000 | Rising C-major arpeggio C4 E4 G4 C5 E5 then held G5, square 25% duty. |
| achievement_b_sparkle.wav | 0.7 | 44100 | 0.7 | 0.1651 | 0 | 0.00000/0.00000 | Nine overlapping high sine twinkles (E6-E7), random pitches, seeded. |
| gameover_a_descend.wav | 0.8 | 44100 | 0.7 | 0.4317 | 0 | 0.00000/0.00000 | Four descending square notes (G4,E4,C4,G3), 0.2 s each. |
| gameover_b_buzz.wav | 0.6 | 44100 | 0.7 | 0.175 | 0 | 0.00000/0.00000 | Sawtooth falling 110->40 Hz with 30 Hz amplitude chop; low buzz and drop. |
| gameover_c_sad.wav | 1.2 | 44100 | 0.7 | 0.157 | 0 | 0.00000/0.00000 | Overlapping triangle A-minor arpeggio (A4 C5 E5 C5 A4 E4) fading out. |
| jump_a_blip.wav | 0.12 | 44100 | 0.7 | 0.3184 | 0 | 0.00000/0.00000 | Square (25% duty) sweep 380->900 Hz, quick decay; classic upward blip. |
| jump_b_flutter.wav | 0.18 | 44100 | 0.7 | 0.1849 | 0 | 0.00000/0.00000 | Triangle ~520-620 Hz with 28 Hz vibrato; soft wobble. |
| jump_c_boing.wav | 0.25 | 44100 | 0.6965 | 0.1732 | 0 | 0.00000/0.00000 | Sine plus quieter square, pitch bending up with slow vibrato; springy boing. |
| jump_d_soft.wav | 0.1 | 44100 | 0.7 | 0.1371 | 0 | 0.00000/0.00000 | White noise mixed with a short sine glide; breathy puff. |
| music_arcade_loop.wav | 29.538 | 22050 | 0.5 | 0.104 | 0 | 0.00000/0.00000 | 130 bpm, 16 bars, Am-F-C-G; square lead, triangle bass, kick/snare/hi-hat noise. |
| music_menu_loop.wav | 22.857 | 22050 | 0.4 | 0.1231 | 0 | 0.00000/0.00000 | 84 bpm, 8 bars, same chords; sparser softer lead, triangle bass, no drums. |
| score_a_ping.wav | 0.15 | 44100 | 0.7 | 0.3425 | 0 | 0.00000/0.00000 | Two square notes C6 then G6; short ping. |
| score_b_coin.wav | 0.2 | 44100 | 0.7 | 0.3081 | 0 | 0.00000/0.00000 | Two square notes B5 then E6, second longer; coin-like. |

Waveform plot: audio_waveforms.png (rows in alphabetical file order).
Loops: ends fall on bar boundaries, note tails wrap onto the start, 4 ms fades at both ends. A seam click is unlikely but unheard.
Jump sounds are all under 0.3 s for per-flap use.
