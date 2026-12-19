"""Sound design, synthesised from scratch (no samples, no copyright issues).

Left ball  -> deep marimba "bonk", pitch climbs one pentatonic step per level
Right balls-> dense sparkling rain of high plucks (louder when more hit at once)
Wall break -> low thud + crack, then a power-up arpeggio / sparkle sweep
Intro      -> 3-2-1 beeps and a start whoosh
Finish     -> bright chime arpeggio, sub hit; the loser slides down
"""
import wave
import numpy as np

SR = 44100
PENT = [0, 2, 4, 7, 9]


def midi_hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def pent_note(root, idx):
    return root + 12 * (idx // 5) + PENT[idx % 5]


_cache = {}


def pluck(m, dur=0.28, tau=0.07):
    key = ("p", m, dur, tau)
    if key not in _cache:
        t = np.arange(int(SR * dur)) / SR
        f = midi_hz(m)
        s = (np.sin(2 * np.pi * f * t) * np.exp(-t / tau)
             + 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / (tau * 0.35))
             + 0.12 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / (tau * 0.8)))
        s *= np.minimum(1, t / 0.002)
        _cache[key] = s.astype(np.float32)
    return _cache[key]


def bell(m, dur=1.4):
    key = ("b", m, dur)
    if key not in _cache:
        t = np.arange(int(SR * dur)) / SR
        f = midi_hz(m)
        s = np.zeros_like(t)
        for ratio, amp, tau in ((1, 1.0, 0.55), (2.0, 0.45, 0.35), (2.76, 0.3, 0.22), (4.07, 0.18, 0.12), (5.4, 0.1, 0.08)):
            s += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / tau)
        s *= np.minimum(1, t / 0.002)
        _cache[key] = (s * 0.5).astype(np.float32)
    return _cache[key]


def thud(dur=0.45, f0=130, f1=42):
    t = np.arange(int(SR * dur)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / 0.13)
    return (s * np.minimum(1, t / 0.001)).astype(np.float32)


def crack(dur=0.18, seed=1):
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    hp = noise - np.convolve(noise, np.ones(18) / 18, mode="same")     # crude high-pass
    return (hp * np.exp(-t / 0.035) * 0.55).astype(np.float32)


def whoosh(dur=0.9, rising=True, seed=3):
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    noise = rng.standard_normal(n + 800)
    lows = []
    for w in (260, 90, 30, 10):
        lows.append(np.convolve(noise, np.ones(w) / w, mode="same")[:n] * (w ** 0.5) * 0.6)
    x = np.linspace(0, 1, n)
    if not rising:
        x = 1 - x
    pos = x * 3.0
    out = np.zeros(n)
    for i, lo in enumerate(lows):
        wgt = np.clip(1 - np.abs(pos - i), 0, 1)
        out += lo * wgt
    env = np.sin(np.pi * np.linspace(0, 1, n)) ** 1.3
    return (out * env * 0.5).astype(np.float32)


def slide(dur=0.9, f0=420, f1=110):
    t = np.arange(int(SR * dur)) / SR
    f = f0 * (f1 / f0) ** (t / dur)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return (s * np.exp(-t / 0.45) * np.minimum(1, t / 0.01)).astype(np.float32)


class Mix:
    def __init__(self, dur):
        self.buf = np.zeros((int(SR * dur) + SR, 2), np.float32)

    def add(self, t, sig, gain=1.0, pan=0.0):
        i = int(t * SR)
        if i < 0 or i >= len(self.buf):
            return
        n = min(len(sig), len(self.buf) - i)
        l = gain * np.cos((pan + 1) * np.pi / 4)
        r = gain * np.sin((pan + 1) * np.pi / 4)
        self.buf[i:i + n, 0] += sig[:n] * l
        self.buf[i:i + n, 1] += sig[:n] * r


def build(frames_dur, events, intro, levels, seed=5):
    rng = np.random.default_rng(seed)
    mix = Mix(frames_dur)
    win_t, win_side = events["win"]
    win_t += intro

    # --- intro: 3-2-1 + start ------------------------------------------------
    if intro > 0:
        step = intro / 3
        for i in range(3):
            t = np.arange(int(SR * 0.14)) / SR
            beep = np.sin(2 * np.pi * 880 * t) * np.exp(-t / 0.06)
            mix.add(i * step + 0.02, beep.astype(np.float32), 0.5)
        mix.add(intro - 0.25, whoosh(0.5, True), 0.55)
    mix.add(intro, pluck(84, 0.5, 0.2), 0.35)       # soft start ping
    mix.add(intro, pluck(91, 0.5, 0.2), 0.22)

    # --- hits ---------------------------------------------------------------
    last_right_click = -1.0
    for t, side, n, k in events["hits"]:
        T = t + intro
        if side == "left":
            note = pent_note(48, k)                    # one pentatonic step per level
            mix.add(T, pluck(note, 0.4, 0.11), 0.55, -0.55)
        else:
            if T - last_right_click < 1 / 110:
                continue
            last_right_click = T
            g = 0.018 + 0.05 * min(1.0, np.log10(n + 1) / 2.2)
            idx = int(rng.integers(0, 10))
            mix.add(T, pluck(pent_note(72, idx), 0.2, 0.045), g, 0.55)

    # --- wall breaks ----------------------------------------------------------
    for t, side, k, y in events["breaks"]:
        T = t + intro
        pan = -0.55 if side == "left" else 0.55
        if k + 1 >= levels:
            continue                                   # last wall is handled by the finish sound
        mix.add(T, thud(), 0.5, pan)
        mix.add(T, crack(0.1, seed=k), 0.12, pan)
        base = pent_note(60, k)
        if side == "left":                             # power-up arpeggio
            for j in range(3):
                mix.add(T + 0.05 + 0.06 * j, pluck(pent_note(60, k + 2 * j), 0.35, 0.12), 0.3, pan)
        else:                                          # sparkle sweep for the new balls
            for j in range(6):
                mix.add(T + 0.03 * j, pluck(pent_note(72, j + k // 2), 0.25, 0.07), 0.16, pan)

    # --- tension bed ----------------------------------------------------------
    n = int(SR * (win_t - intro))
    t = np.arange(n) / SR
    f = 82 * (1 + 1.2 * t / t[-1])
    bed = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 3 * t))
    bed *= np.linspace(0.02, 0.09, n)
    mix.add(intro, bed.astype(np.float32), 1.0)

    # --- finish ---------------------------------------------------------------
    pan = -0.4 if win_side == "left" else 0.4
    mix.add(win_t, thud(0.8, 160, 36), 0.85)
    mix.add(win_t, crack(0.14, 9), 0.15)
    for j, m in enumerate((72, 76, 79, 84, 88)):
        mix.add(win_t + 0.05 + 0.09 * j, bell(m), 0.42, pan * (1 - j / 5))
    mix.add(win_t + 0.0, whoosh(0.8, False), 0.45)
    mix.add(win_t + 0.1, slide(), 0.18, -pan)          # loser slides down

    # --- master ---------------------------------------------------------------
    out = mix.buf[: int(SR * frames_dur)]
    out = np.tanh(out * 1.25) / np.tanh(1.25)
    fade = int(SR * 0.4)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    out *= 0.80 / max(1e-6, np.abs(out).max())
    return out


def write_wav(path, data):
    pcm = (np.clip(data, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
