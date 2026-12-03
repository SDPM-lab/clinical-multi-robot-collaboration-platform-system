"""Original audio for MediSyncEcosystemFinaleV5, synthesized from scratch (no samples).

Run from promo-video/:  python3 scripts/medisync-ecosystem-finale-v5-audio.py
Writes to public/medisync-ecosystem-finale-v5/:
  medisync-sonic-logo.wav  - the MediSync sonic logo (stand-alone, 2.4 s)
  score.wav                - 11 s underscore retimed to the V5 picture, C major like V3
  sonic-logo-timeline.png  - waveform + layer timeline for QA

Sonic logo layout (t = 0 is composition frame 215; LOGO_LOCK_FRAME 227 is t = 0.400 s):
  A  Digital Rise   0.00-0.40  soft triangle glide G4 -> G5, swelling into the lock
  B  Brand Chime    0.40/0.50/0.62  G5 -> D6 -> C6 (rise a fifth, settle on the tonic):
                    soft bell + glass-like attack partial + light harmonics
  C  Warm Resolve   0.55-2.10  detuned C major pad (C4 E4 G4 C5) under the wordmark,
                    gone by the time the tagline completes
A short Schroeder reverb and gentle panning give the stereo space.
"""
from pathlib import Path
import wave

import numpy as np

SR = 48000
OUT = Path("public/medisync-ecosystem-finale-v5")
G4, C4, E4, C5, G5, C6, D6 = 392.0, 261.626, 329.628, 523.251, 783.991, 1046.502, 1174.659


def pan(mono: np.ndarray, p: float) -> np.ndarray:
    return np.stack([mono * np.sqrt((1 - p) / 2), mono * np.sqrt((1 + p) / 2)], axis=1)


def bell(dur: float, hz: float, tau: float) -> np.ndarray:
    t = np.arange(int(SR * dur)) / SR
    attack = np.minimum(1, t / 0.004)
    body = np.sin(2 * np.pi * hz * t) * np.exp(-t / tau)
    harm = 0.30 * np.sin(2 * np.pi * 2 * hz * t) * np.exp(-t / (tau * 0.45))
    third = 0.10 * np.sin(2 * np.pi * 3.003 * hz * t) * np.exp(-t / (tau * 0.25))
    glass = 0.16 * np.sin(2 * np.pi * 4.18 * hz * t) * np.exp(-t / 0.045)  # glass-like pluck transient
    return attack * (body + harm + third + glass)


def reverb(x: np.ndarray, wet: float) -> np.ndarray:
    """Small Schroeder reverb: 4 parallel combs + 2 allpasses, block-vectorised."""
    def comb(sig, delay, g):
        y = sig.copy()
        for k in range(delay, len(y), delay):
            end = min(k + delay, len(y))
            y[k:end] += g * y[k - delay:end - delay]
        return y

    def allpass(sig, delay, g):
        y = np.zeros_like(sig)
        for n in range(len(sig)):
            d = y[n - delay] if n >= delay else 0.0
            xd = sig[n - delay] if n >= delay else 0.0
            y[n] = -g * sig[n] + xd + g * d
        return y

    out = np.zeros_like(x)
    for ch in range(2):
        s = x[:, ch]
        r = sum(comb(s, int(SR * d), g) for d, g in [(0.0297, 0.62), (0.0371, 0.6), (0.0411, 0.58), (0.0437, 0.56)]) / 4
        r = allpass(allpass(r, int(SR * 0.005) + ch * 7, 0.6), int(SR * 0.0017) + ch * 3, 0.6)
        out[:, ch] = r
    return x * (1 - wet * 0.4) + out * wet


def sonic_logo(legato: bool = False) -> tuple[np.ndarray, dict]:
    """legato=False is the V5 version. legato=True (V6) lets the rise glide straight into the first
    chime note instead of dipping to silence 30 ms before it, and evens the chime spacing."""
    n = int(SR * 2.4)
    mix = np.zeros((n, 2))
    lock = 0.40

    # A - Digital Rise: exponential glide G4 -> G5, soft triangle (odd harmonics only, low level), swelling.
    t = np.arange(int(SR * (lock + (0.15 if legato else 0)))) / SR
    hz = G4 * 2 ** (np.minimum(t, lock) / lock)  # legato: holds G5, the chime's first note
    phase = 2 * np.pi * np.cumsum(hz) / SR
    tri = np.sin(phase) - np.sin(3 * phase) / 9 + np.sin(5 * phase) / 25
    shimmer = 0.25 * np.sin(2 * phase) * np.minimum(t / lock, 1)
    if legato:
        env = np.where(t < lock, (t / lock) ** 2.2, np.exp(-(t - lock) / 0.035))
    else:
        env = (t / lock) ** 2.2 * (1 - np.clip((t - lock + 0.03) / 0.03, 0, 1))
    rise = 0.14 * env * (tri + shimmer)
    mix[: len(rise)] += pan(rise, -0.15) + pan(rise, 0.15) * 0.6

    # B - Brand Chime: three-note motif on the lock frame.
    steps = [0, 0.11, 0.22] if legato else [0, 0.10, 0.22]
    for at, hz_, lvl, p in [(lock + steps[0], G5, 0.34, -0.2), (lock + steps[1], D6, 0.27, 0.22), (lock + steps[2], C6, 0.36, 0.0)]:
        i = int(SR * at)
        note = lvl * bell((n - i) / SR, hz_, 0.42 if hz_ != C6 else 0.62)[: n - i]
        mix[i:i + len(note)] += pan(note, p)

    # C - Warm Resolve: detuned C major pad, attack under the chime, peak during the wordmark.
    start, end = 0.55, 2.10
    t = np.arange(int(SR * (end - start))) / SR
    span = end - start
    env = np.minimum(1, t / 0.32) * np.clip(1 - (t - 0.55) / (span - 0.55), 0, 1) ** 1.6
    pad = np.zeros((len(t), 2))
    for hz_, p in [(C4, -0.35), (E4, 0.3), (G4, -0.1), (C5, 0.2)]:
        for detune, side in [(0.9985, -0.25), (1.0015, 0.25)]:
            v = np.sin(2 * np.pi * hz_ * detune * t) + 0.18 * np.sin(4 * np.pi * hz_ * detune * t)
            pad += pan(0.040 * env * v, np.clip(p + side, -1, 1))
    i = int(SR * start)
    mix[i:i + len(t)] += pad

    mix = reverb(mix, 0.32)
    fade = int(SR * 0.08)
    mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
    mix *= 10 ** (-3 / 20) / np.abs(mix).max()  # peak -3 dBFS
    return mix, {"rise": (0, lock), "chime": [lock + x for x in steps], "resolve": (start, end)}


def score() -> np.ndarray:
    """Underscore retimed to V5: plucks quicken through the waterfall and convergence,
    then clear the space for the sonic logo (no brand chord of its own, unlike V3)."""
    n = SR * 11
    s = np.zeros((n, 2))

    def add(at, dur, hz, level, p, kind):
        t = np.arange(int(SR * dur)) / SR
        prog = t / dur
        if kind == "pad":  # sustained bed (no hole under narration pauses), fades over the last 1.6 s
            env = np.minimum(1, t / 0.8) * np.clip((dur - t) / 1.6, 0, 1)
        else:
            env = np.minimum(1, t / 0.008) * np.exp(-prog * 6) * (1 - prog)
        tone = np.sin(2 * np.pi * hz * t) + 0.24 * np.sin(4 * np.pi * hz * t) + 0.07 * np.sin(6 * np.pi * hz * t)
        i = int(SR * at)
        seg = pan(env * level * tone, p)[: n - i]
        s[i:i + len(seg)] += seg

    for hz, p in [(261.626, -0.25), (329.628, 0.1), (391.995, 0.25)]:
        add(0.06, 10.9, hz, 0.012, p, "pad")
    add(0.06, 6.6, 493.883, 0.009, 0, "pad")  # maj7 colour, gone before the chime

    notes = [523.25, 659.255, 783.991, 587.33, 659.255, 880.0]
    at, i = 0.12, 0
    while at < 5.9:
        add(at, 0.27, notes[i % len(notes)], 0.030 + 0.0011 * i, (-1) ** i * 0.29, "pluck")
        if at < 1.2:
            gap = 0.40
        elif at < 3.5:
            gap = 0.32
        else:
            gap = 0.30 - 0.17 * (at - 3.5) / 2.4
        at += gap
        i += 1
    return s


def write(path: Path, x: np.ndarray) -> None:
    pcm = (np.clip(x, -0.999, 0.999) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(pcm.tobytes())


def timeline(x: np.ndarray, marks: dict, path: Path) -> None:
    from PIL import Image, ImageDraw, ImageFont

    W, H = 1600, 420
    img = Image.new("RGB", (W, H), "#faf7f2")
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
    bold = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
    dur = len(x) / SR
    px = lambda t: 60 + (W - 100) * t / dur
    mono = np.abs(x).max(axis=1)
    cols = np.array_split(mono, W - 100)
    mid = 190
    for c, col in enumerate(cols):
        a = col.max() / 0.708 * 120
        d.line([(60 + c, mid - a), (60 + c, mid + a)], fill="#f77900")
    for t in np.arange(0, dur + 1e-6, 0.2):
        d.line([(px(t), 320), (px(t), 326)], fill="#544b45")
        d.text((px(t) - 14, 330), f"{t:.1f}s", fill="#544b45", font=font)
    bands = [("A  Digital Rise", *marks["rise"], "#e9c8a8"), ("C  Warm Resolve", *marks["resolve"], "#d9cfc4")]
    for k, (label, a, b, color) in enumerate(bands):
        y = 362 + k * 26
        d.rectangle([px(a), y, px(b), y + 18], fill=color)
        d.text((px(a) + 6, y), label, fill="#25221f", font=font)
    for k, (t, name) in enumerate(zip(marks["chime"], ["G5", "D6", "C6"])):
        d.line([(px(t), 40), (px(t), 315)], fill="#d65b25", width=2)
        d.text((px(t) + 4, 40 + 20 * k), f"B  {name}", fill="#d65b25", font=font)
    d.text((60, 8), "medisync-sonic-logo.wav  ·  t=0 is f215  ·  LOGO_LOCK_FRAME f227 = t 0.40 s (7.567 s in the video)", fill="#25221f", font=bold)
    img.save(path)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    logo, marks = sonic_logo()
    write(OUT / "medisync-sonic-logo.wav", logo)
    write(OUT / "score.wav", score())
    timeline(logo, marks, OUT / "sonic-logo-timeline.png")
    print("sonic logo peak dBFS", round(20 * np.log10(np.abs(logo).max()), 2), "length", len(logo) / SR)
