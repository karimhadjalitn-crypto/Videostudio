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


def shepard(dur, f_lo=55.0, octaves=7, speed=0.35, seed=0):
    """Endlessly rising Shepard glissando (speed = octaves per second)."""
    t = np.arange(int(SR * dur)) / SR
    out = np.zeros_like(t)
    for i in range(octaves):
        pos = (i + speed * t) % octaves                    # position in octaves above f_lo
        f = f_lo * 2 ** pos
        amp = np.exp(-0.5 * ((pos - octaves / 2) / (octaves / 5)) ** 2)
        out += amp * np.sin(2 * np.pi * np.cumsum(f) / SR)
    return (out / octaves * 2.2).astype(np.float32)


def heartbeat():
    return np.concatenate([thud(0.16, 90, 40) * 1.0, np.zeros(int(SR * 0.09), np.float32),
                           thud(0.3, 80, 36) * 0.75]).astype(np.float32)


def build(total, events, warp, slow, lead_changes, levels, hero="left", seed=5):
    """warp: sim time -> video time.  slow: (video_start, video_end) of the slow-motion finale."""
    rng = np.random.default_rng(seed)
    mix = Mix(total)
    win_s, win_side = events["win"]
    win_t = warp(win_s)
    slow0, slow1 = slow

    mix.add(0.0, pluck(84, 0.5, 0.2), 0.3)                 # start ping on frame 1
    mix.add(0.0, whoosh(0.6, False), 0.3)

    # --- hits -------------------------------------------------------------------
    last_right = -1.0
    for t, side, n, k in events["hits"]:
        T = warp(t)
        if T >= win_t:
            continue
        pan = -0.5 if side == "left" else 0.5
        if side == hero:
            mix.add(T, pluck(pent_note(48, k), 0.4, 0.11), 0.55, pan)
        else:
            if T - last_right < 1 / 110:
                continue
            last_right = T
            g = 0.016 + 0.045 * min(1.0, np.log10(n + 1) / 2.5)
            mix.add(T, pluck(pent_note(72, int(rng.integers(0, 10))), 0.2, 0.045), g, pan)

    # --- wall breaks: thud + crack + reward jingle ----------------------------------
    for t, side, k, y in events["breaks"]:
        if k + 1 >= levels:
            continue
        T = warp(t)
        pan = -0.5 if side == "left" else 0.5
        mix.add(T, thud(), 0.5, pan)
        mix.add(T, crack(0.1, seed=k), 0.12, pan)
        if side == hero:
            for j in range(3):
                mix.add(T + 0.05 + 0.06 * j, pluck(pent_note(60, k + 2 * j), 0.35, 0.12), 0.3, pan)
        else:
            for j in range(6):
                mix.add(T + 0.03 * j, pluck(pent_note(72, j + k // 2), 0.25, 0.07), 0.15, pan)

    # --- pulse: kick that speeds up the whole race (entrainment + escalation) ---------
    bpm0, bpm1 = 100.0, 156.0
    T = 0.35
    kick = thud(0.22, 120, 48)
    while T < slow0:
        mix.add(T, kick, 0.22)
        bpm = bpm0 + (bpm1 - bpm0) * (T / slow0) ** 1.3
        T += 60.0 / bpm

    # --- Shepard riser into the finale, then a hard cut (the drop) ------------------
    r0 = max(0.0, slow0 - 6.0)
    rise = shepard(slow0 - r0, speed=0.45)
    rise *= np.linspace(0.0, 1.0, len(rise)) ** 1.6
    mix.add(r0, rise, 0.2)

    # --- slow motion: everything drops out, heartbeat only ----------------------------
    mix.add(slow0, whoosh(0.9, False, seed=11), 0.45)
    mix.add(slow0, slide(0.9, 260, 55), 0.25)
    T = slow0 + 0.15
    while T < win_t - 0.2:
        mix.add(T, heartbeat(), 0.6)
        T += 0.78

    # --- lead changes ---------------------------------------------------------------
    for t, who in lead_changes:
        T = warp(t)
        pan = -0.5 if who == "left" else 0.5
        mix.add(T, whoosh(0.5, True, seed=7), 0.3, pan)
        mix.add(T, bell(84, 0.9), 0.28, pan)

    # --- finish -------------------------------------------------------------------
    pan = -0.4 if win_side == "left" else 0.4
    mix.add(win_t, thud(0.9, 170, 32), 1.0)
    mix.add(win_t, crack(0.16, 9), 0.2)
    mix.add(win_t, whoosh(0.9, False), 0.45)
    for j, m in enumerate((72, 76, 79, 84, 88)):
        mix.add(win_t + 0.08 + 0.09 * j, bell(m), 0.42, pan * (1 - j / 5))
    mix.add(win_t + 0.12, slide(), 0.16, -pan)

    out = mix.buf[: int(SR * total)]
    out = np.tanh(out * 1.25) / np.tanh(1.25)
    fade = int(SR * 0.25)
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
