"""V2 soundtrack for MediSyncMasterCutV2 (SaaS-style hook track): one music bed in a single style plus a small,
crisp UI sound-effect kit. Reads src/master/timeline.json so section changes follow the edit.

  python3 scripts/master-audio.py   ->  public/master-audio/*.wav
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
VERSION = 3 if sys.argv[1:] == ["3"] else 2
OUT = ROOT / "public" / f"master-audio-v{VERSION}"
SR = 48000
rng = np.random.default_rng(7)

timeline = json.loads((ROOT / "src" / "master" / f"timeline-v{VERSION}.json").read_text())
FPS = timeline["fps"]
blocks = timeline["blocks"]
lengths = [b["duration"] + sum(round((b1 - a1) * (k - 1)) for a1, b1, k in b.get("slow", [])) + b.get("tail", 0) for b in blocks]
starts = [0]
for i in range(1, len(blocks)):
    starts.append(starts[-1] + lengths[i - 1] - timeline["joins"][i - 1]["length"])
TOTAL = starts[-1] + lengths[-1]
block_start = lambda bid: starts[[b["id"] for b in blocks].index(bid)]
sec = lambda frames: frames / FPS


def write(name, stereo):
    stereo = np.clip(stereo, -1, 1)
    pcm = (stereo * 32767).astype("<i2")
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x); acc = 0.0
    # one-pole, vectorised in blocks via cumulative filter on short buffers
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def onepole_fast(x, cutoff):
    # scipy-free fast one-pole using lfilter if available
    try:
        from scipy.signal import lfilter
        a = np.exp(-2 * np.pi * cutoff / SR)
        return lfilter([1 - a], [1, -a], x)
    except Exception:
        return lowpass(x, cutoff)


def highpass(x, cutoff):
    return x - onepole_fast(x, cutoff)


def bandsweep(noise, f0, f1):
    """Crude swept band-pass: high-pass then low-pass with time-varying cutoffs (blockwise)."""
    out = np.zeros_like(noise); n = len(noise); block = 512
    from scipy.signal import lfilter
    zi_l = np.zeros(1); zi_h = np.zeros(1)
    for s in range(0, n, block):
        frac = s / max(1, n - 1)
        fc = f0 * (f1 / f0) ** frac
        a_l = np.exp(-2 * np.pi * min(fc * 1.8, 18000) / SR)
        a_h = np.exp(-2 * np.pi * fc * .55 / SR)
        seg = noise[s:s + block]
        lp, zi_l = lfilter([1 - a_l], [1, -a_l], seg, zi=zi_l)
        lp2, zi_h = lfilter([1 - a_h], [1, -a_h], lp, zi=zi_h)
        out[s:s + block] = lp - lp2
    return out


def midi(n):
    return 440 * 2 ** ((n - 69) / 12)


def pan(mono, p=0.0):
    l = np.cos((p + 1) * np.pi / 4); r = np.sin((p + 1) * np.pi / 4)
    return np.stack([mono * l, mono * r], axis=1)


def norm(x, peak):
    m = np.max(np.abs(x)) or 1
    return x * (peak / m)


# ---------------------------------------------------------------------------------------- music
BPM = 112
BEAT = 60 / BPM
BAR = 4 * BEAT
S16 = BEAT / 4
N = int(sec(TOTAL) * SR) + 2 * SR
end_t = sec(TOTAL)
ids = [b["id"] for b in blocks]
sections = [(sec(starts[i]), sec(starts[i] + lengths[i]), ids[i]) for i in range(len(blocks))]
toc_starts = [sec(starts[i]) for i in range(len(blocks)) if ids[i] == "toc"]
finale_t = sec(block_start("finale"))
lock_t = sec(block_start("finale") + timeline["finaleLock"])
phase2_t = sec(block_start("phase2"))


def section_at(t):
    cur = "phase1"
    for a, b, sid in sections:
        if a <= t:
            cur = sid
    return cur


def add(buf, at, stereo):
    i = int(at * SR)
    if i >= len(buf) or i + len(stereo) <= 0:
        return
    j = min(len(buf), i + len(stereo))
    if i < 0:
        stereo = stereo[-i:]; i = 0
    buf[i:j] += stereo[: j - i]


CHORDS = [  # F major, vi – IV – I – V (Dm9, Bbmaj7, Fmaj9, C6)
    (38, [53, 57, 60, 64]),
    (34, [53, 57, 58, 62]),
    (41, [55, 57, 60, 64]),
    (36, [52, 55, 57, 60]),
]
HOOK = [(0, 81, 2), (2, 84, 2), (4, 86, 3), (8, 84, 2), (10, 81, 2), (12, 77, 4),
        (16, 79, 2), (18, 81, 2), (20, 84, 2), (22, 86, 2), (24, 88, 4), (30, 86, 2)]


def fm_bell(f, dur, bright=1.0):
    t = t_axis(dur)
    idx = 2.2 * bright * np.exp(-t / 0.12)
    mod = np.sin(2 * np.pi * f * 2.0 * t)
    s = np.sin(2 * np.pi * f * t + idx * mod) + .25 * np.sin(2 * np.pi * f * 4.01 * t) * np.exp(-t / .05)
    return s * np.exp(-t / 0.32) * np.minimum(1, t / 0.003)


def stab(notes, dur=0.26):
    t = t_axis(dur)
    l = np.zeros_like(t); r = np.zeros_like(t)
    for n in notes:
        f = midi(n)
        for k in range(1, 9):
            l += np.sin(2 * np.pi * f * 1.004 * k * t) / k
            r += np.sin(2 * np.pi * f * .996 * k * t + .5) / k
    env = np.exp(-t / 0.085) * np.minimum(1, t / 0.004)
    return np.stack([onepole_fast(l, 2400) * env, onepole_fast(r, 2400) * env], 1)


def soft_pad(notes, dur):
    t = t_axis(dur)
    s = sum(np.sin(2 * np.pi * midi(n) * t) + .3 * np.sin(4 * np.pi * midi(n) * t) for n in notes)
    return s * np.minimum(1, t / .4) * np.minimum(1, (dur - t) / .4)


def sub(f, dur):
    t = t_axis(dur)
    return np.sin(2 * np.pi * f * t) * np.minimum(1, t / .005) * np.exp(-t / (dur * .9))


def kick():
    t = t_axis(0.3)
    f = 48 + 110 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11) * np.minimum(1, t / .002)


def clap():
    t = t_axis(0.22)
    n = rng.standard_normal(len(t))
    env = np.zeros_like(t)
    for d in (0, .011, .022):
        env += (t >= d) * np.exp(-np.clip(t - d, 0, None) / (0.012 if d < .02 else 0.07))
    return bandsweep(n, 1800, 1500) * env


def shaker():
    t = t_axis(0.05)
    return highpass(rng.standard_normal(len(t)), 6500) * np.exp(-t / 0.012)


def chop(f):
    # tiny "oh" vocal-chop: buzz through two formant resonators
    t = t_axis(0.16)
    saw = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 18))
    from scipy.signal import lfilter, iirpeak
    out = np.zeros_like(saw)
    for fc, q, g in ((520, 6, 1.0), (880, 7, .7), (2400, 9, .25)):
        b, a = iirpeak(fc, q, fs=SR)
        out += g * lfilter(b, a, saw)
    return out * np.minimum(1, t / .01) * np.exp(-t / 0.06)


def riser(dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR
    noise = bandsweep(rng.standard_normal(n), 400, 7000) * (t / dur) ** 2
    tone = np.sin(2 * np.pi * np.cumsum(300 * 2 ** (2.5 * t / dur)) / SR) * (t / dur) ** 3 * .25
    return (noise + tone) * np.minimum(1, (dur - t) / .03)


music = np.zeros((N, 2)); send = np.zeros((N, 2)); duck = np.ones(N)
K, C, SH = kick(), clap(), shaker()
bar = 0; t0 = 0.0
while t0 < end_t + BAR:
    mid = t0 + BAR / 2
    sec_id = section_at(mid)
    toc = sec_id == "toc"
    intro = sec_id == "phase1" and t0 < 8 * BAR
    fin = t0 >= finale_t - 0.05
    after_lock = t0 >= lock_t - BAR * .5
    bass, chord = CHORDS[0 if after_lock else bar % 4]
    groove = not (toc or intro or fin)
    # glue pad
    add(music, t0, pan(soft_pad(chord, BAR + .35), 0) * (0.010 if groove else 0.016))
    # syncopated stabs
    if not after_lock:
        for s16 in (0, 3, 6, 10, 13):
            if not groove and s16 not in (0, 6):
                continue
            st = stab(chord) * (0.05 if groove else 0.04)
            add(music, t0 + s16 * S16, st); add(send, t0 + s16 * S16, st * .35)
    # sub bass
    if groove:
        for s16, mult, d in ((0, 1, 5), (6, 1, 2), (8, 1, 5), (14, 2, 2)):
            add(music, t0 + s16 * S16, pan(sub(midi(bass) * mult, d * S16), 0) * .2)
    # drums
    if groove:
        for b in range(4):
            at = t0 + b * BEAT
            add(music, at, pan(K * (.42 if b % 2 == 0 else .32), 0))
            k_i = int(at * SR); dl = int(.22 * SR)
            if k_i < N:
                env = 1 - .6 * np.exp(-np.arange(dl) / (.07 * SR))
                m = min(dl, N - k_i); duck[k_i:k_i + m] = np.minimum(duck[k_i:k_i + m], env[:m])
            if b in (1, 3):
                add(music, at, pan(C * .16, .05)); add(send, at, pan(C * .12, 0))
        for s16 in range(16):
            add(music, t0 + s16 * S16, pan(SH * (.05 if s16 % 2 else .025), -.3 + .6 * (s16 % 2)))
        if bar % 2 == 1:
            ch = chop(midi(chord[-1] + 12)) * .05
            add(music, t0 + 14 * S16, pan(ch, .25)); add(send, t0 + 14 * S16, pan(ch, -.25) * .6)
    # hook: always in menus / intro / finale, every 4th bar quietly in the groove
    hook_on = (not groove) or bar % 4 == 2
    if hook_on and not after_lock:
        half = bar % 2
        for s16, n, ln in HOOK:
            if (s16 >= 16) != bool(half):
                continue
            at = t0 + (s16 - 16 * half) * S16
            b = fm_bell(midi(n), ln * S16 + .35) * (.07 if not groove else .045)
            add(music, at, pan(b, .2)); add(send, at, pan(b, -.2) * .7)
    t0 += BAR; bar += 1

# risers into every contents menu
for ts in toc_starts:
    r = riser(1.6)
    add(music, ts - 1.6, pan(r * .07, 0)); add(send, ts - 1.6, pan(r * .05, 0))
# final resolve at the logo: wide Fmaj9 bell chord
for n in (53, 60, 64, 67, 69, 72, 76):
    b = fm_bell(midi(n), 4.0, .6) * .05
    add(music, lock_t - .03, pan(b, (n % 5 - 2) * .15)); add(send, lock_t - .03, pan(b, 0) * .8)
music[:, 0] *= duck; music[:, 1] *= duck


def reverb(x):
    from scipy.signal import lfilter
    out = np.zeros_like(x)
    for ch in range(2):
        y = np.zeros(len(x))
        for d, g in ((1557, .82), (1617, .81), (1491, .83), (1422, .84)):
            d = int(d * SR / 44100) + ch * 23
            a = np.zeros(d + 1); a[0] = 1; a[d] = -g
            y += lfilter([1], a, x[:, ch])
        for d, g in ((225, .5), (556, .5)):
            d = int(d * SR / 44100)
            b = np.zeros(d + 1); b[0] = -g; b[d] = 1
            a = np.zeros(d + 1); a[0] = 1; a[d] = -g
            y = lfilter(b, a, y)
        out[:, ch] = onepole_fast(y, 6000) * .12
    return out


music += reverb(send)
tt = np.arange(N) / SR
music *= np.clip(tt / 1.0, 0, 1)[:, None] * np.clip((end_t - tt) / 1.8, 0, 1)[:, None]
OUT.mkdir(parents=True, exist_ok=True)
write("music", norm(music, 0.7))
if VERSION == 3:
    sys.exit(0)

# ------------------------------------------------------------------------------------ sfx kit
def sfx_click():
    t = t_axis(0.07)
    tick = highpass(rng.standard_normal(len(t)), 3500) * np.exp(-t / 0.004)
    tone = np.sin(2 * np.pi * 2100 * t) * np.exp(-t / 0.018)
    return pan(norm(.55 * tick + tone, .7), 0)


def sfx_scroll(dur=2.2, start_gap=0.045, end_gap=0.16):
    # scroll-wheel ratchet that brakes: crisp ticks whose spacing widens, over a faint air bed
    out = np.zeros(int(dur * SR)); at = 0.0; i = 0
    while at < dur - 0.05:
        frac = at / dur
        t = t_axis(0.03)
        f = 3400 - 900 * frac + rng.uniform(-120, 120)
        tk = (highpass(rng.standard_normal(len(t)), 4500) * np.exp(-t / 0.003) * .6
              + np.sin(2 * np.pi * f * t) * np.exp(-t / 0.006))
        amp = (1 - .55 * frac) * (0.8 + .2 * (i % 2))
        k = int(at * SR); out[k:k + len(tk)] += tk[: len(out) - k] * amp
        at += start_gap + (end_gap - start_gap) * frac ** 1.6; i += 1
    air = bandsweep(rng.standard_normal(len(out)), 5000, 2500) * np.exp(-np.arange(len(out)) / SR / 0.9) * .12
    return pan(norm(out + air, .55), .1)


def sfx_type():
    t = t_axis(0.05)
    k = highpass(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.006)
    return pan(norm(k + .5 * np.sin(2 * np.pi * 1250 * t) * np.exp(-t / 0.01), .4), -.15)


def sfx_check():
    t = t_axis(0.7)
    a = np.sin(2 * np.pi * 1046.5 * t) + .3 * np.sin(2 * np.pi * 2093 * t)
    b = np.sin(2 * np.pi * 1568 * t) + .3 * np.sin(2 * np.pi * 3136 * t)
    sa = a * np.exp(-t / 0.12)
    sb = np.zeros_like(t); d = int(0.07 * SR); sb[d:] = (b * np.exp(-t / 0.22))[: len(t) - d]
    return pan(norm(sa * .7 + sb, .55), .05)


def sfx_tick(step):
    t = t_axis(0.12)
    f = 880 * 2 ** (step * 2 / 12)
    return pan(norm(np.sin(2 * np.pi * f * t) * np.exp(-t / 0.035) + .2 * np.sin(4 * np.pi * f * t) * np.exp(-t / .02), .42), 0)


def sfx_pop():
    t = t_axis(0.2)
    f = 420 + 700 * (1 - np.exp(-t / 0.02))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return pan(norm(np.sin(ph) * np.exp(-t / 0.05), .45), 0)


def sfx_whoosh(dur=0.9, f0=350, f1=5200, p0=-.6, p1=.6):
    n = int(dur * SR); t = np.arange(n) / SR
    body = bandsweep(rng.standard_normal(n), f0, f1)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.6
    shimmer = sum(np.sin(2 * np.pi * f * t) for f in (2637, 3136, 3951)) * np.clip((t / dur - .55) / .45, 0, 1) ** 2 * np.exp(-np.maximum(0, t - dur * .8) / .12)
    mono = body * env + .05 * shimmer
    pans = np.linspace(p0, p1, n)
    l = np.cos((pans + 1) * np.pi / 4); r = np.sin((pans + 1) * np.pi / 4)
    return norm(np.stack([mono * l, mono * r], 1), .6)


def sfx_ping():
    t = t_axis(0.9)
    s = sum(a * np.sin(2 * np.pi * f * t) for f, a in ((1318.5, 1), (1975.5, .5), (2637, .25)))
    return pan(norm(s * np.exp(-t / 0.28) * np.minimum(1, t / .003), .4), 0)


def sfx_shimmer(dur=1.2):
    t = t_axis(dur); s = np.zeros_like(t)
    for i, n in enumerate([81, 85, 88, 90, 93, 97]):
        d = i * 0.06
        tt = np.clip(t - d, 0, None)
        s += (t >= d) * np.sin(2 * np.pi * midi(n) * tt) * np.exp(-tt / 0.35)
    return norm(np.stack([s, np.roll(s, int(.012 * SR))], 1), .4)


def sfx_chime():
    t = t_axis(3.0); s = np.zeros_like(t)
    for f, a in ((midi(74), 1), (midi(81), .7), (midi(86), .45)):
        for ratio, amp in ((1, 1), (2.76, .35), (5.4, .12)):
            s += a * amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / (1.3 / ratio))
    return norm(np.stack([s, np.roll(s, int(.008 * SR))], 1), .55)


write("click", sfx_click())
write("scroll", sfx_scroll())
write("type", sfx_type())
write("check", sfx_check())
for k in range(1, 8):
    write(f"tick{k}", sfx_tick(k))
write("pop", sfx_pop())
write("push", sfx_whoosh(1.1, 300, 6000, -.3, .3))
write("swipe", sfx_whoosh(1.4, 2200, 700, -.8, .8))
write("cube", sfx_whoosh(1.1, 500, 2600, .7, -.7))
write("zoom", sfx_whoosh(0.45, 800, 7000, 0, 0))
write("ping", sfx_ping())
write("shimmer", sfx_shimmer())
write("chime", sfx_chime())


def sfx_dingdong():
    # "ding-dong" success: bright bell G6 then E6, like a soft doorbell / task-created confirmation
    t = t_axis(1.4); s = np.zeros_like(t)
    for at, n in ((0.0, 91), (0.2, 88)):
        tt = np.clip(t - at, 0, None); on = t >= at
        f = midi(n)
        s += on * (np.sin(2 * np.pi * f * tt) + .35 * np.sin(2 * np.pi * f * 2.0 * tt) * np.exp(-tt / .15)
                   + .12 * np.sin(2 * np.pi * f * 3.01 * tt)) * np.exp(-tt / 0.45) * np.minimum(1, tt / .002)
    return norm(np.stack([s, np.roll(s, int(.01 * SR))], 1), .55)


write("dingdong", sfx_dingdong())
print(f"master audio: {sec(TOTAL):.2f}s, phase2 {phase2_t:.2f}s, finale {finale_t:.2f}s, lock {lock_t:.2f}s")


def sfx_rise(dur=1.6):
    # gentle, gradually rising tail (replaces per-item ticks/keystrokes)
    t = t_axis(dur)
    f = 520 * 2 ** (1.4 * (t / dur) ** 1.3)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = (np.sin(ph) + .3 * np.sin(2 * ph)) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** .8
    s += .25 * np.sin(2 * np.pi * np.cumsum(f * 2.0) / SR) * (t / dur) ** 2
    return norm(np.stack([s, np.roll(s, int(.015 * SR))], 1), .35)


write("rise", sfx_rise())
