"""Synthesise the MediSync master-cut soundtrack: one music bed in a single style plus a small,
crisp UI sound-effect kit. Reads src/master/timeline.json so section changes follow the edit.

  python3 scripts/master-audio.py   ->  public/master-audio/*.wav
"""
import json
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "master-audio"
SR = 48000
rng = np.random.default_rng(7)

timeline = json.loads((ROOT / "src" / "master" / "timeline.json").read_text())
FPS = timeline["fps"]
blocks = timeline["blocks"]
lengths = [b["duration"] + sum(h for _, h in b.get("holds", [])) for b in blocks]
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
BPM = 100
BEAT = 60 / BPM
BAR = 4 * BEAT
N = int(sec(TOTAL) * SR) + SR
music = np.zeros((N, 2))
CHORDS = [  # (bass, pad voicing) — D major: I  V/3  vi7  IVmaj9
    (38, [57, 61, 64, 66]),
    (37, [57, 61, 64, 69]),
    (35, [54, 57, 62, 66]),
    (43, [55, 59, 62, 66]),
]
phase2_t = sec(block_start("phase2"))
finale_t = sec(block_start("finale"))
lock_t = sec(block_start("finale") + timeline["finaleLock"])
end_t = sec(TOTAL)


def add(buf, at, stereo):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(stereo))
    buf[i:j] += stereo[: j - i]


def pad_bar(notes, dur, bright):
    t = t_axis(dur)
    sig = np.zeros_like(t)
    for n in notes:
        f = midi(n)
        for det in (-0.07, 0.0, 0.06):
            ff = f * 2 ** (det / 12)
            for k in range(1, 7):
                sig += np.sin(2 * np.pi * ff * k * t + k) / (k ** 1.6)
    sig = onepole_fast(sig, 700 + 1300 * bright)
    env = np.minimum(1, t / 0.35) * np.minimum(1, (dur - t) / 0.35 + 0.0)
    return sig * np.clip(env, 0, 1)


def pluck(f, dur=0.42):
    t = t_axis(dur)
    s = (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t))
    return s * np.exp(-t / 0.16) * np.minimum(1, t / 0.004)


def kick():
    t = t_axis(0.32)
    f = 46 + 95 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.13) * np.minimum(1, t / 0.002)


def hat():
    t = t_axis(0.06)
    return highpass(rng.standard_normal(len(t)), 7000) * np.exp(-t / 0.014)


def snap():
    t = t_axis(0.16)
    body = highpass(rng.standard_normal(len(t)), 1800) * np.exp(-t / 0.045)
    return body + .4 * np.sin(2 * np.pi * 210 * t) * np.exp(-t / 0.03)


pad_bus = np.zeros(N); bass_bus = np.zeros(N); drum_bus = np.zeros((N, 2)); pluck_bus = np.zeros((N, 2))
duck = np.ones(N)
bar_i = 0
t0 = 0.0
K, H, S = kick(), hat(), snap()
while t0 < end_t + BAR:
    bass, voicing = CHORDS[bar_i % 4]
    in_intro = t0 < phase2_t - 0.01
    in_finale = t0 >= finale_t - BAR * .25
    after_lock = t0 >= lock_t - 0.01
    bright = 0.15 if in_intro else (0.35 if in_finale else 0.6)
    if after_lock:
        bass, voicing = CHORDS[0]
    p = pad_bar(voicing, BAR + 0.4, bright)
    i = int(t0 * SR)
    if i >= N:
        break
    j = min(N, i + len(p)); pad_bus[i:j] += p[: j - i] * 0.07
    # sub bass: root sustained, follows kick
    if not in_intro:
        tb = t_axis(BAR)
        b = np.sin(2 * np.pi * midi(bass) * tb) * np.minimum(1, tb / 0.02) * np.minimum(1, (BAR - tb) / 0.05)
        j = min(N, i + len(b)); bass_bus[i:j] += b[: j - i] * 0.22
    # pluck arpeggio in 8ths (sparser in intro / finale)
    pattern = [0, 1, 2, 3, 2, 1, 2, 3]
    for s8 in range(8):
        if (in_intro or in_finale) and s8 % 2:
            continue
        n = voicing[pattern[s8]] + 12
        at = t0 + s8 * BEAT / 2
        if at > end_t:
            break
        pl = pluck(midi(n)) * (0.11 if not in_intro else 0.08)
        st = pan(pl, -0.35 if s8 % 2 else 0.35)
        add(pluck_bus, at, st)
        add(pluck_bus, at + BEAT * .75, st[:, ::-1] * .32)  # dotted-8th echo
    # drums only in the main body
    if not in_intro and not in_finale:
        for beat in range(4):
            at = t0 + beat * BEAT
            if beat in (0, 2):
                add(drum_bus, at, pan(K * .55, 0))
                k_i = int(at * SR)
                dl = int(0.28 * SR)
                env = 1 - 0.55 * np.exp(-np.arange(dl) / (0.09 * SR))
                duck[k_i:k_i + dl] = np.minimum(duck[k_i:k_i + dl], env[: max(0, min(dl, N - k_i))])
            if beat in (1, 3):
                add(drum_bus, at, pan(S * .16, .1))
            add(drum_bus, at + BEAT / 2, pan(H * .09, -.2))
    t0 += BAR
    bar_i += 1

music += pan(pad_bus * duck, 0) + pan(bass_bus * duck, 0) + pluck_bus + drum_bus
# final resolve: wide Dmaj9 swell at the brand lock
tf = t_axis(end_t - lock_t + 1)
swell = np.zeros_like(tf)
for n in [50, 57, 61, 64, 66, 69, 73]:
    swell += np.sin(2 * np.pi * midi(n) * tf) * .6 + .25 * np.sin(4 * np.pi * midi(n) * tf)
swell *= np.minimum(1, tf / 0.25) * np.exp(-tf / 3.5) * 0.06
add(music, lock_t - 0.05, pan(swell, 0))
# overall fades
tt = np.arange(N) / SR
music *= np.clip(tt / 1.2, 0, 1)[:, None]
music *= np.clip((end_t - tt) / 1.6, 0, 1)[:, None]
OUT.mkdir(parents=True, exist_ok=True)
write("music", norm(music, 0.72))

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
