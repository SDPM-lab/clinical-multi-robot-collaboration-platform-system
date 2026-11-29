"""Audio for MediSyncEcosystemFinaleV6 (12 s version of V5 with slower narration).

Run from promo-video/:  python3 scripts/medisync-ecosystem-finale-v6-audio.py
Reuses the V5 synthesis code. The sonic logo is V5's in legato mode (the rise glides straight into
the first chime note, no dip before it). The score is the same C major pad + plucks, re-timed to
V6's picture: plucks quicken through the waterfall (to 4.0 s) and keep accelerating through the
convergence and logo morph until the rise takes over (7.95 s), so the rhythm never drops out
before the chime; the pad sustains to 12 s and fades over the last 1.6 s.
Writes public/medisync-ecosystem-finale-v6/{medisync-sonic-logo.wav,score.wav}.
"""
import importlib.util
from pathlib import Path

import numpy as np

spec = importlib.util.spec_from_file_location("v5audio", Path(__file__).with_name("medisync-ecosystem-finale-v5-audio.py"))
v5 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v5)

SR = v5.SR
OUT = Path("public/medisync-ecosystem-finale-v6")
DURATION, WATERFALL_END, CONVERGENCE_END = 12.0, 4.0, 7.95


def score() -> np.ndarray:
    n = int(SR * DURATION)
    s = np.zeros((n, 2))

    def add(at, dur, hz, level, p, kind):
        t = np.arange(int(SR * dur)) / SR
        prog = t / dur
        if kind == "pad":
            env = np.minimum(1, t / 0.8) * np.clip((dur - t) / 1.6, 0, 1)
        else:
            env = np.minimum(1, t / 0.008) * np.exp(-prog * 6) * (1 - prog)
        tone = np.sin(2 * np.pi * hz * t) + 0.24 * np.sin(4 * np.pi * hz * t) + 0.07 * np.sin(6 * np.pi * hz * t)
        i = int(SR * at)
        seg = v5.pan(env * level * tone, p)[: n - i]
        s[i:i + len(seg)] += seg

    for hz, p in [(261.626, -0.25), (329.628, 0.1), (391.995, 0.25)]:
        add(0.06, DURATION - 0.1, hz, 0.012, p, "pad")
    add(0.06, 7.4, 493.883, 0.009, 0, "pad")  # maj7 colour, gone before the chime (8.37 s)

    notes = [523.25, 659.255, 783.991, 587.33, 659.255, 880.0]
    at, i = 0.12, 0
    while at < CONVERGENCE_END:
        add(at, 0.27, notes[i % len(notes)], 0.030 + 0.0011 * min(i, 20), (-1) ** i * 0.29, "pluck")
        if at < 1.2:
            gap = 0.40
        elif at < WATERFALL_END:
            gap = 0.32
        else:
            gap = 0.30 - 0.18 * (at - WATERFALL_END) / (CONVERGENCE_END - WATERFALL_END)
        at += gap
        i += 1
    return s


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    logo, marks = v5.sonic_logo(legato=True)
    v5.write(OUT / "medisync-sonic-logo.wav", logo)
    v5.write(OUT / "score.wav", score())
    print("sonic logo peak dBFS", round(20 * np.log10(np.abs(logo).max()), 2))
