"""Spinner arena: a circle, rotating arms, balls keep spawning in random colours.
When balls of different colours touch, one takes the other's colour (rich-get-richer), so the colours
fight for the arena until one colour owns it.  All colours/sounds are our own (synthesised).

    python3 spin.py [--seeds]        # search seeds (no render)
    python3 spin.py [--stills]       # preview frames
    python3 spin.py                  # full render -> output/05_arena_de.mp4
"""
import math, os, subprocess, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import audio

W, H, FPS = 1080, 1920, 30
SUB = 4
CX, CY, R = 540, 905, 400          # arena (TikTok-safe: x 140..940, y 505..1305)
BR = 9.0                            # ball radius
V0 = 250.0                          # cruising speed px/s
BG = (9, 6, 17)
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"

COLORS = [  # name, rgb
    ("ROT", (255, 45, 70)), ("BLAU", (45, 120, 255)), ("GRÜN", (50, 235, 95)),
    ("GELB", (255, 214, 0)), ("LILA", (176, 78, 255)), ("TÜRKIS", (0, 225, 215)),
]
NC = len(COLORS)

# arms: (appear_t, centre radius, span rad, omega rad/s, start angle)
ARMS = [(0.0, 150.0, 4.4, 1.5, 0.0), (9.0, 215.0, 3.6, -1.15, 2.0), (18.0, 280.0, 3.0, 0.9, 4.0)]
ARM_TH = 20.0
N_FINAL = 1550
T_MAX = 62.0


def spawn_count(t):
    """cumulative number of balls: a few at first, then faster and faster"""
    return int(N_FINAL * min(1.0, (t / 40.0)) ** 1.9) + 4


class Sim:
    def __init__(self, seed, conv=0.06, gamma=1.7):
        self.rng = np.random.default_rng(seed)
        self.conv, self.gamma = conv, gamma
        cap = N_FINAL + 50
        self.p = np.zeros((cap, 2)); self.v = np.zeros((cap, 2))
        self.c = np.zeros(cap, int); self.born = np.zeros(cap)
        self.n = 0
        self.t = 0.0
        self.events = {"spawn": [], "arm": [], "arm_on": [], "conv": []}
        self.share_hist = []

    # ------------------------------------------------------------------ spawn
    def spawn(self):
        for _ in range(10):
            a = self.rng.uniform(0, 2 * math.pi); d = R * 0.93 * math.sqrt(self.rng.uniform(0.03, 1))
            q = np.array([CX + d * math.cos(a), CY + d * math.sin(a)])
            if self.n and np.min(np.hypot(*(self.p[:self.n] - q).T)) < 2 * BR + 1:
                continue
            if self.arm_dist(q) < BR + ARM_TH / 2 + 2:
                continue
            i = self.n
            self.p[i] = q
            ang = self.rng.uniform(0, 2 * math.pi)
            self.v[i] = V0 * np.array([math.cos(ang), math.sin(ang)])
            self.c[i] = self.rng.integers(NC)
            self.born[i] = self.t
            self.n += 1
            self.events["spawn"].append((self.t, int(self.c[i]), float(q[0])))
            return True
        return False

    # ------------------------------------------------------------------- arms
    def arm_state(self, t):
        out = []
        for (t0, rc, span, om, a0) in ARMS:
            if t >= t0:
                out.append((rc, span, a0 + om * (t - t0), om))
        return out

    def arm_dist(self, q):
        dmin = 1e9
        for rc, span, a0, om in self.arm_state(self.t):
            d = math.hypot(q[0] - CX, q[1] - CY)
            ang = math.atan2(q[1] - CY, q[0] - CX)
            rel = (ang - a0) % (2 * math.pi)
            if rel <= span:
                dmin = min(dmin, abs(d - rc))
            else:
                for e in (a0, a0 + span):
                    dmin = min(dmin, math.hypot(q[0] - CX - rc * math.cos(e), q[1] - CY - rc * math.sin(e)))
        return dmin

    def collide_arms(self, dt):
        P, V, n = self.p[:self.n], self.v[:self.n], self.n
        hits = 0
        for rc, span, a0, om in self.arm_state(self.t):
            dx, dy = P[:, 0] - CX, P[:, 1] - CY
            d = np.hypot(dx, dy) + 1e-9
            ang = np.arctan2(dy, dx)
            rel = np.mod(ang - a0, 2 * np.pi)
            inside = rel <= span
            # nearest point on the arm's centre line
            px = np.where(inside, CX + rc * dx / d, 0.0)
            py = np.where(inside, CY + rc * dy / d, 0.0)
            ex0, ey0 = CX + rc * math.cos(a0), CY + rc * math.sin(a0)
            ex1, ey1 = CX + rc * math.cos(a0 + span), CY + rc * math.sin(a0 + span)
            d0 = np.hypot(P[:, 0] - ex0, P[:, 1] - ey0); d1 = np.hypot(P[:, 0] - ex1, P[:, 1] - ey1)
            use0 = d0 < d1
            px = np.where(inside, px, np.where(use0, ex0, ex1)); py = np.where(inside, py, np.where(use0, ey0, ey1))
            nx, ny = P[:, 0] - px, P[:, 1] - py
            nd = np.hypot(nx, ny) + 1e-9
            m = nd < BR + ARM_TH / 2
            if not m.any():
                continue
            nx, ny = nx / nd, ny / nd
            pen = (BR + ARM_TH / 2 - nd) * m
            P[:, 0] += nx * pen; P[:, 1] += ny * pen
            sx, sy = -om * (py - CY), om * (px - CX)            # surface velocity
            rvx, rvy = V[:, 0] - sx, V[:, 1] - sy
            vn = rvx * nx + rvy * ny
            mm = m & (vn < 0)
            f = np.where(mm, -(1 + 0.85) * vn, 0.0)
            V[:, 0] += f * nx; V[:, 1] += f * ny
            for i in np.nonzero(mm & (np.abs(vn) > 90))[0][:3]:
                self.events["arm"].append((self.t, float(abs(vn[i])), float(P[i, 0])))
            hits += int(mm.sum())
        return hits

    # ----------------------------------------------------------- ball <-> ball
    def collide_balls(self):
        n = self.n
        if n < 2:
            return
        P, V = self.p[:n], self.v[:n]
        cs = 2 * BR
        G = int(2 * R / cs) + 4
        gx = np.clip(((P[:, 0] - (CX - R)) / cs).astype(int) + 1, 1, G - 2)
        gy = np.clip(((P[:, 1] - (CY - R)) / cs).astype(int) + 1, 1, G - 2)
        cid = gx * G + gy
        order = np.argsort(cid, kind="stable")
        cs_ = cid[order]
        start = np.searchsorted(cs_, np.arange(G * G))
        rank = np.arange(n) - start[cs_]
        S = 5
        ok = rank < S
        T = -np.ones((G * G, S), int)
        T[cs_[ok], rank[ok]] = order[ok]
        T = T.reshape(G, G, S)
        A = T[1:-1, 1:-1]
        ia_l, ib_l = [], []
        iu = np.triu_indices(S, 1)
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 1)):
            B = T[1 + dx:G - 1 + dx, 1 + dy:G - 1 + dy]
            if dx == 0 and dy == 0:
                ia, ib = A[..., iu[0]].ravel(), A[..., iu[1]].ravel()
            else:
                ia = np.broadcast_to(A[..., :, None], A.shape + (S,)).ravel()
                ib = np.broadcast_to(B[..., None, :], B.shape[:2] + (S, S)).ravel()
            m = (ia >= 0) & (ib >= 0)
            ia_l.append(ia[m]); ib_l.append(ib[m])
        ia, ib = np.concatenate(ia_l), np.concatenate(ib_l)
        if len(ia) == 0:
            return
        d = P[ia] - P[ib]
        dist = np.hypot(d[:, 0], d[:, 1]) + 1e-9
        m = dist < cs
        if not m.any():
            return
        ia, ib, d, dist = ia[m], ib[m], d[m], dist[m]
        nrm = d / dist[:, None]
        pen = (cs - dist) * 0.5
        for k in range(2):
            dx_ = np.bincount(ia, nrm[:, 0] * pen, n) - np.bincount(ib, nrm[:, 0] * pen, n)
            dy_ = np.bincount(ia, nrm[:, 1] * pen, n) - np.bincount(ib, nrm[:, 1] * pen, n)
            P[:, 0] += dx_ * 0.6; P[:, 1] += dy_ * 0.6
            break
        rel = ((V[ia] - V[ib]) * nrm).sum(1)
        j = np.where(rel < 0, -(1 + 0.6) * rel * 0.5, 0.0)
        V[:, 0] += np.bincount(ia, j * nrm[:, 0], n) - np.bincount(ib, j * nrm[:, 0], n)
        V[:, 1] += np.bincount(ia, j * nrm[:, 1], n) - np.bincount(ib, j * nrm[:, 1], n)
        # colour fight
        ca, cb = self.c[ia], self.c[ib]
        diff = ca != cb
        if diff.any():
            cnt = np.bincount(self.c[:n], minlength=NC).astype(float) + 1.0
            wa, wb = cnt[ca] ** self.gamma, cnt[cb] ** self.gamma
            pa_wins = wa / (wa + wb)                       # chance that a's colour spreads to b
            roll = self.rng.random(len(ia))
            fire = diff & (roll < self.conv)
            a_wins = self.rng.random(len(ia)) < pa_wins
            new = self.c.copy()
            sel = fire & a_wins
            new[ib[sel]] = ca[sel]
            sel = fire & ~a_wins
            new[ia[sel]] = cb[sel]
            self.c[:n] = new[:n]
            k = int(fire.sum())
            if k:
                self.events["conv"].append((self.t, k))

    # -------------------------------------------------------------------- step
    def step(self, dt):
        self.t += dt
        n = self.n
        self.p[:n] += self.v[:n] * dt
        # walls
        d = np.hypot(self.p[:n, 0] - CX, self.p[:n, 1] - CY) + 1e-9
        out = d > R - BR
        if out.any():
            nx = (self.p[:n, 0] - CX) / d; ny = (self.p[:n, 1] - CY) / d
            self.p[:n, 0] = np.where(out, CX + nx * (R - BR), self.p[:n, 0])
            self.p[:n, 1] = np.where(out, CY + ny * (R - BR), self.p[:n, 1])
            vn = self.v[:n, 0] * nx + self.v[:n, 1] * ny
            f = np.where(out & (vn > 0), -(1.9) * vn, 0.0)
            self.v[:n, 0] += f * nx; self.v[:n, 1] += f * ny
        self.collide_arms(dt)
        self.collide_balls()
        # keep them lively: nudge speeds toward V0 (free ones only matter)
        sp = np.hypot(self.v[:n, 0], self.v[:n, 1]) + 1e-9
        k = 1 + 0.8 * dt * (V0 / sp - 1)
        self.v[:n] *= np.clip(k, 0.9, 1.15)[:, None]

    def shares(self):
        cnt = np.bincount(self.c[:self.n], minlength=NC)
        return cnt / max(1, cnt.sum())


def run(seed, record=False, conv=0.06, gamma=1.7):
    s = Sim(seed, conv, gamma)
    frames = []
    arms_seen = 0
    dt = 1 / FPS / SUB
    fi = 0
    end_t = None
    while True:
        t_v = fi / FPS
        tries = 0
        while s.n < spawn_count(s.t) and tries < 6:
            tries += 1
            s.spawn()
        for t0, *_ in ARMS:
            if s.t <= t0 < s.t + 1 / FPS and t0 > 0:
                s.events["arm_on"].append((t0,))
        for _ in range(SUB):
            s.step(dt)
        sh = s.shares()
        s.share_hist.append(sh)
        if record:
            frames.append((s.p[:s.n].copy(), s.c[:s.n].copy(), s.born[:s.n].copy(), s.t, s.arm_state(s.t)))
        fi += 1
        if end_t is None and (sh.max() >= 0.97 and s.n >= N_FINAL * 0.8 or s.t > T_MAX):
            end_t = s.t
        if end_t is not None and s.t > end_t + 3.2:
            break
    return s, frames, end_t


def leader_changes(hist):
    lead = [int(np.argmax(h)) for h in hist]
    ch = [(i / FPS, lead[i]) for i in range(1, len(lead)) if lead[i] != lead[i - 1] and hist[i].max() > 0.3]
    return ch


# =============================================================================== render
_fonts = {}


def F(size):
    size = int(round(size))
    if size not in _fonts:
        _fonts[size] = ImageFont.truetype(FONT, size)
    return _fonts[size]


def mul(c, a):
    return tuple(max(0, min(255, int(v * a))) for v in c)


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


_sprites = {}


def sprite(ci, size):
    key = (ci, size)
    if key not in _sprites:
        base = _sprites.get((ci, 0))
        if base is None:
            S = 160
            y, x = np.mgrid[0:S, 0:S]
            nx, ny = (x - S / 2 + 0.5) / (S / 2), (y - S / 2 + 0.5) / (S / 2)
            rr = np.hypot(nx, ny)
            nz = np.sqrt(np.clip(1 - rr ** 2, 0, 1))
            lam = np.clip(-0.45 * nx - 0.55 * ny + 0.7 * nz, 0, 1)
            col = np.array(COLORS[ci][1], float)
            shade = 0.45 + 0.75 * lam
            rgb = col[None, None, :] * shade[..., None]
            spec = np.clip((-0.45 * nx - 0.55 * ny + 0.7 * nz - 0.86) / 0.14, 0, 1) ** 2
            rgb = rgb + 255 * 0.55 * spec[..., None]
            rim = np.clip((rr - 0.82) / 0.18, 0, 1)
            rgb = rgb * (1 - 0.35 * rim[..., None])
            alpha = np.clip((1 - rr) * (S / 2) / 1.5, 0, 1)
            a = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
            base = Image.fromarray(a, "RGBA")
            _sprites[(ci, 0)] = base
        sp = base.resize((size, size), Image.LANCZOS)
        _sprites[key] = (sp.convert("RGB"), sp.getchannel("A"))
    return _sprites[key]


class Renderer:
    def __init__(self, sim, frames, end_t):
        self.sim, self.frames, self.end_t = sim, frames, end_t
        self.hist = sim.share_hist
        self.win = int(np.argmax(self.hist[-1]))
        self.base = self._base()

    def _base(self):
        img = Image.new("RGB", (W, H), BG)
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        g.ellipse(((CX - R - 4) / 2, (CY - R - 4) / 2, (CX + R + 4) / 2, (CY + R + 4) / 2), outline=(70, 60, 120), width=5)
        glow = glow.filter(ImageFilter.GaussianBlur(7)).resize((W, H), Image.BILINEAR)
        img = ImageChops.add(img, glow)
        d = ImageDraw.Draw(img)
        d.ellipse((CX - R - 3, CY - R - 3, CX + R + 3, CY + R + 3), outline=(235, 232, 255), width=5)
        return img

    def _txt(self, d, xy, s, size, fill, stroke=0):
        d.text(xy, s, font=F(size), fill=fill, anchor="mm", stroke_width=stroke, stroke_fill=(0, 0, 0))

    def _fit(self, d, s, size, maxw):
        while d.textlength(s, font=F(size)) > maxw and size > 16:
            size -= 2
        return size

    def render(self, fi):
        pos, cols, born, t, arms = self.frames[fi]
        img = self.base.copy()
        d = ImageDraw.Draw(img)
        ended = t >= self.end_t
        # arms (grow in)
        for k, (rc, span, a0, om) in enumerate(arms):
            t0 = ARMS[k][0]
            gr = ease_out((t - t0) / 0.6)
            sp = span * gr
            bb = (CX - rc - ARM_TH / 2, CY - rc - ARM_TH / 2, CX + rc + ARM_TH / 2, CY + rc + ARM_TH / 2)
            d.arc(bb, math.degrees(a0), math.degrees(a0 + sp), fill=(150, 152, 168), width=int(ARM_TH))
            d.arc((bb[0] + 5, bb[1] + 5, bb[2] - 5, bb[3] - 5), math.degrees(a0), math.degrees(a0 + sp),
                  fill=(205, 207, 220), width=4)
            for e in (a0, a0 + sp):
                ex, ey = CX + rc * math.cos(e), CY + rc * math.sin(e)
                d.ellipse((ex - ARM_TH / 2, ey - ARM_TH / 2, ex + ARM_TH / 2, ey + ARM_TH / 2), fill=(150, 152, 168))
        # gear
        ga = ARMS[0][4] + ARMS[0][3] * t
        pts = []
        for j in range(24):
            rr = 30 if j % 2 == 0 else 22
            for da in (-0.06, 0.06):
                pts.append((CX + rr * math.cos(ga + (j + da) * math.pi / 12), CY + rr * math.sin(ga + (j + da) * math.pi / 12)))
        d.polygon(pts, fill=(190, 192, 206))
        d.ellipse((CX - 9, CY - 9, CX + 9, CY + 9), fill=(60, 60, 75))
        # balls
        dim = 0.35 if ended else 1.0
        size0 = int(2 * BR + 2)
        for (x, y), ci, b in zip(pos, cols, born):
            age = t - b
            size = size0
            if age < 0.3:
                size = max(4, int(size0 * (ease_out(age / 0.18) + 0.35 * math.sin(min(age, 0.3) / 0.3 * math.pi) * 0.5)))
            rgb, m = sprite(int(ci), size)
            img.paste(rgb, (int(x - size / 2), int(y - size / 2)), m)
        if ended:
            ov = Image.new("RGB", (W, H), BG)
            mask = Image.new("L", (W, H), 0)
            ImageDraw.Draw(mask).ellipse((CX - R, CY - R, CX + R, CY + R), fill=150)
            img.paste(ov, (0, 0), mask)
            d = ImageDraw.Draw(img)
        # header
        title = "WELCHE FARBE GEWINNT?"
        self._txt(d, (W // 2, 255), title, self._fit(d, title, 80, 960), WHITE, 6)
        names = [c[0] for c in COLORS]
        sz = 44
        gap = 34
        while sum(d.textlength(n, font=F(sz)) for n in names) + gap * (NC - 1) > 940:
            sz -= 2
        total = sum(d.textlength(n, font=F(sz)) for n in names) + gap * (NC - 1)
        x = W / 2 - total / 2
        for n, (_, rgb) in zip(names, COLORS):
            w = d.textlength(n, font=F(sz))
            d.text((x + w / 2, 340), n, font=F(sz), fill=rgb, anchor="mm", stroke_width=4, stroke_fill=(0, 0, 0))
            x += w + gap
        pulse = 0.8 + 0.2 * math.sin(t * 5)
        cta = "SCHREIB DEINE FARBE IN DIE KOMMENTARE"
        self._txt(d, (W // 2, 412), cta, self._fit(d, cta, 36, 940), mul(WHITE, pulse), 4)
        # share bar
        sh = self.hist[fi]
        x = 140.0
        order = np.argsort(-sh)
        for ci in range(NC):
            w = 800 * sh[ci]
            if w >= 1:
                d.rectangle((x, 1352, x + w, 1378), fill=COLORS[ci][1])
            x += w
        ld = int(order[0])
        lab = f"{COLORS[ld][0]}  {int(round(sh[ld] * 100))} %"
        self._txt(d, (W // 2, 1425), lab, 52, COLORS[ld][1], 5)
        if ended:
            self._winner(d, t - self.end_t)
        return img.tobytes()

    def _winner(self, d, tb):
        slide = ease_out(tb / 0.3)
        sc = 0.7 + 0.3 * slide + 0.08 * math.exp(-tb / 0.12) * slide
        name, rgb = COLORS[self.win]
        cx, cy = W // 2, CY
        bw, bh = 880 * sc, 350 * sc
        d.rounded_rectangle((cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2), 36, fill=(8, 5, 14),
                            outline=mul(rgb, slide), width=7)
        head = f"{name} GEWINNT"
        self._txt(d, (cx, cy - 95 * sc), head, self._fit(d, head, 130, 800) * sc, mul(rgb, slide))
        pulse = 0.78 + 0.22 * math.sin(tb * 7)
        q = "HAST DU RICHTIG GETIPPT?"
        self._txt(d, (cx, cy + 5 * sc), q, self._fit(d, q, 52, 800) * sc, mul(WHITE, slide * pulse))
        q2 = "SCHREIB 'RICHTIG' ODER 'FALSCH' IN DIE KOMMENTARE"
        self._txt(d, (cx, cy + 90 * sc), q2, self._fit(d, q2, 34, 800) * sc, mul((200, 200, 215), slide))


WHITE = (255, 255, 255)

# =============================================================================== audio


def thin(evts, min_gap, key=lambda e: e[0]):
    out, last = [], -9
    for e in evts:
        if key(e) - last >= min_gap:
            out.append(e); last = key(e)
    return out


def build_audio(sim, end_t, hist, total):
    rng = np.random.default_rng(11)
    mix = audio.Mix(total + 2)
    ev = sim.events
    # colour -> pentatonic degree; the whole scale drifts upward as the arena fills
    for (t, ci, x) in thin(ev["spawn"], 0.035):
        idx = ci + 2 * int(t / 14)
        m = audio.pent_note(55, idx)
        busy = len([1 for e in ev["spawn"][:1] if e])             # (kept simple)
        mix.add(t, audio.pluck(m, 0.3, 0.06), 0.13, (x - CX) / R * 0.7)
    for (t, sp, x) in thin(ev["arm"], 0.09):
        mix.add(t, audio.pluck(36 + int(sp / 60) % 5, 0.16, 0.03), 0.10, (x - CX) / R * 0.7)
    for (t, k) in thin(ev["conv"], 0.07):
        f = 650 + 1300 * float(hist[min(len(hist) - 1, int(t * FPS))].max())
        n = int(audio.SR * 0.09)
        tt = np.arange(n) / audio.SR
        blip = np.sin(2 * np.pi * (f + 900 * tt / 0.09 * 0.5) * tt) * np.exp(-tt / 0.03)
        mix.add(t, blip.astype(np.float32), 0.05 * min(2.0, 1 + k / 6), rng.uniform(-0.6, 0.6))
    for (t0,) in ev["arm_on"]:
        mix.add(t0, audio.whoosh(0.7, True, seed=4), 0.35)
        mix.add(t0 + 0.4, audio.bell(84, 1.0), 0.3)
    # accelerating pulse under everything
    t, bpm = 0.4, 96.0
    while t < end_t - 0.5:
        mix.add(t, audio.thud(0.3, 110, 45), 0.2 + 0.1 * min(1, t / end_t))
        bpm = 96 + 70 * (t / end_t) ** 1.5
        t += 60.0 / bpm
    # riser into the decision
    rs = max(0.0, end_t - 6.0)
    sig = audio.shepard(6.0 + 0.3)
    env = np.minimum(1, np.arange(len(sig)) / audio.SR / 5.0) ** 2
    mix.add(rs, (sig * env).astype(np.float32), 0.20)
    # finish
    mix.add(end_t, audio.thud(0.9, 170, 32), 1.0)
    mix.add(end_t, audio.crack(0.16, 9), 0.2)
    mix.add(end_t, audio.whoosh(0.9, False), 0.45)
    for j, m in enumerate((72, 76, 79, 84, 88)):
        mix.add(end_t + 0.08 + 0.09 * j, audio.bell(m), 0.42, (j - 2) * 0.15)
    out = mix.buf[: int(audio.SR * total)]
    out = np.tanh(out * 1.25) / np.tanh(1.25)
    fade = int(audio.SR * 0.25)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    out *= 0.80 / max(1e-6, np.abs(out).max())
    return out


SEED, CONV, GAMMA = 4, 0.02, 1.0
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")
VIDEO_ID = "05_arena_de"


def main():
    os.makedirs(OUT, exist_ok=True)
    sim, frames, end_t = run(SEED, record=True, conv=CONV, gamma=GAMMA)
    r = Renderer(sim, frames, end_t)
    n = len(frames)
    total = n / FPS
    print(f"balls={sim.n} frames={n} end_t={end_t:.1f}s winner={COLORS[r.win][0]} "
          f"lead changes={[(round(t, 1), COLORS[c][0]) for t, c in leader_changes(sim.share_hist)]}", flush=True)
    if "--stills" in sys.argv:
        for name, v in (("a", 1.0), ("b", 6.0), ("c", 12.0), ("d", 20.0), ("e", 30.0), ("f", end_t - 1.0), ("g", end_t + 1.2)):
            fi = min(n - 1, int(v * FPS))
            Image.frombytes("RGB", (W, H), r.render(fi)).save(f"{OUT}/still_{name}.png")
        return
    wav = f"{OUT}/{VIDEO_ID}.wav"
    audio.write_wav(wav, build_audio(sim, end_t, sim.share_hist, total))
    mp4 = f"{OUT}/{VIDEO_ID}.mp4"
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", mp4]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    for fi in range(n):
        ff.stdin.write(r.render(fi))
        if fi % 150 == 0:
            print(f"frame {fi}/{n} {time.time() - t0:.0f}s", flush=True)
    ff.stdin.close(); ff.wait(); os.remove(wav)
    print("done ->", mp4)


if __name__ == "__main__":
    main()
