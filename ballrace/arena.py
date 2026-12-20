"""Satisfying "crusher" arena.

A gear sits in the middle of a circle.  Hook-shaped arms (half circles) hang on the gear and turn in
opposite directions like scissors: when they meet they close into a ring, when they part again the
ring becomes a shrinking lens.  A ball caught in there gets crushed - it bursts and several new balls
of a fresh colour pop out.  1 -> 3 -> 12 -> ... until the circle is full; after that every crushed
ball simply changes colour, so the arms paint swirling colour fields.

    python3 arena.py --seeds N     # quick seed search (no render)
    python3 arena.py --stills      # preview frames
    python3 arena.py               # full render -> output/<VIDEO_ID>.mp4
"""
import math, os, subprocess, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import audio

W, H, FPS, SUB = 1080, 1920, 30, 4
CX, CY, R = 540.0, 880.0, 410.0
BR = 11.0                       # ball radius
CAP = 1080                      # balls when the circle is "full"
V0 = 110.0                      # floating speed
ARM_A = 0.40 * R                # radius of each hook (half circle through the pivot)
ARM_TH = 18.0
GEAR_R = 26.0
OMEGA = 1.9                    # rad/s, each arm (opposite directions)
DURATION = 46.0
SPAWN_R = 1.35 * ARM_A
PAINT_T = 1.6                   # full circle: how long a fresh colour keeps spreading to touching balls
PAINT_P = 0.07

PALETTE = [(40, 110, 255), (255, 225, 0), (175, 60, 255), (0, 220, 120), (255, 45, 70), (0, 215, 230),
           (255, 120, 0), (255, 60, 200), (140, 255, 40), (90, 70, 255)]


class Arena:
    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        cap = CAP + 60
        self.p = np.zeros((cap, 2)); self.v = np.zeros((cap, 2))
        self.c = np.zeros(cap, int); self.born = np.zeros(cap); self.immune = np.zeros(cap)
        self.squeeze = np.zeros(cap)
        self.paint = np.zeros(cap)
        self.n = 0
        self.t = 0.0
        self.colour_idx = 0
        self.last_crush_t = -9.0
        self.batch_t = -9.0
        self.batch_pt = None
        self.batch_new = True
        self.batch_k = 0
        self.fx = []                    # (t, x, y, rgb, kind)
        self.events = {"wall": [], "arm": [], "crush": [], "spawn": []}
        a = self.rng.uniform(0, 2 * math.pi); d = self.rng.uniform(0.55, 0.8) * R
        self._add(CX + d * math.cos(a), CY + d * math.sin(a), 0, self.rng.uniform(0, 2 * math.pi))
        self.phase0 = self.rng.uniform(0, 2 * math.pi)

    def _add(self, x, y, ci, ang, sp=V0):
        i = self.n
        self.p[i] = (x, y); self.v[i] = (sp * math.cos(ang), sp * math.sin(ang))
        self.c[i] = ci; self.born[i] = self.t; self.immune[i] = self.t + 0.5; self.squeeze[i] = 0
        self.paint[i] = self.t + PAINT_T if self.n >= CAP else 0.0
        self.n += 1

    def _remove(self, idx):
        keep = np.ones(self.n, bool); keep[idx] = False
        m = int(keep.sum())
        for arr in (self.p, self.v, self.c, self.born, self.immune, self.squeeze, self.paint):
            arr[:m] = arr[:self.n][keep]
        self.n = m

    # ------------------------------------------------------------------ arms
    def arms(self, t):
        """(centre x, y, start angle, omega) of each half-circle arm; arc covers [b0, b0 + pi]."""
        f1 = self.phase0 + OMEGA * t
        f2 = self.phase0 - OMEGA * t
        out = []
        for f, om, side in ((f1, OMEGA, 1), (f2, -OMEGA, 0)):
            cx, cy = CX + ARM_A * math.cos(f), CY + ARM_A * math.sin(f)
            b0 = f + math.pi if side else f            # arm 1: pivot -> far point, arm 2: far point -> pivot
            out.append((cx, cy, b0, om))
        return out

    def _arm_contact(self, P, cx, cy, b0):
        dx, dy = P[:, 0] - cx, P[:, 1] - cy
        d = np.hypot(dx, dy) + 1e-9
        rel = np.mod(np.arctan2(dy, dx) - b0, 2 * np.pi)
        inside = rel <= math.pi
        e0 = (cx + ARM_A * math.cos(b0), cy + ARM_A * math.sin(b0))
        e1 = (cx + ARM_A * math.cos(b0 + math.pi), cy + ARM_A * math.sin(b0 + math.pi))
        d0 = np.hypot(P[:, 0] - e0[0], P[:, 1] - e0[1]); d1 = np.hypot(P[:, 0] - e1[0], P[:, 1] - e1[1])
        u0 = d0 < d1
        px = np.where(inside, cx + ARM_A * dx / d, np.where(u0, e0[0], e1[0]))
        py = np.where(inside, cy + ARM_A * dy / d, np.where(u0, e0[1], e1[1]))
        nx, ny = P[:, 0] - px, P[:, 1] - py
        nd = np.hypot(nx, ny) + 1e-9
        return px, py, nx / nd, ny / nd, BR + ARM_TH / 2 - nd

    def collide_obstacles(self):
        n = self.n
        P, V = self.p[:n], self.v[:n]
        normals = []
        for cx, cy, b0, om in self.arms(self.t):
            px, py, nx, ny, pen = self._arm_contact(P, cx, cy, b0)
            m = pen > 0
            normals.append((m, nx, ny, pen))
            if not m.any():
                continue
            pp = np.where(m, pen, 0.0)
            P[:, 0] += nx * pp; P[:, 1] += ny * pp
            sx, sy = -om * (py - CY), om * (px - CX)
            rvx, rvy = V[:, 0] - sx, V[:, 1] - sy
            vn = rvx * nx + rvy * ny
            hit = m & (vn < 0)
            f = np.where(hit, -1.8 * vn, 0.0)
            V[:, 0] += f * nx; V[:, 1] += f * ny
            for i in np.nonzero(hit & (vn < -60))[0][:4]:
                self.events["arm"].append((self.t, float(-vn[i]), float(P[i, 0])))
        # gear
        dx, dy = P[:, 0] - CX, P[:, 1] - CY
        d = np.hypot(dx, dy) + 1e-9
        pen = BR + GEAR_R - d
        m = pen > 0
        nx, ny = dx / d, dy / d
        normals.append((m, nx, ny, pen))
        if m.any():
            pp = np.where(m, pen, 0.0)
            P[:, 0] += nx * pp; P[:, 1] += ny * pp
            vn = V[:, 0] * nx + V[:, 1] * ny
            f = np.where(m & (vn < 0), -1.8 * vn, 0.0)
            V[:, 0] += f * nx; V[:, 1] += f * ny
        # squeezed between two obstacles pushing in opposite directions?
        sq = np.zeros(n, bool)
        for i in range(len(normals)):
            for j in range(i + 1, len(normals)):
                mi, nxi, nyi, _ = normals[i]; mj, nxj, nyj, _ = normals[j]
                sq |= mi & mj & (nxi * nxj + nyi * nyj < -0.25)
        return sq

    # ------------------------------------------------------------ ball-ball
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
        iu = np.triu_indices(S, 1)
        ia_l, ib_l = [], []
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 1)):
            if dx == 0 and dy == 0:
                ia, ib = A[..., iu[0]].ravel(), A[..., iu[1]].ravel()
            else:
                B = T[1 + dx:G - 1 + dx, 1 + dy:G - 1 + dy]
                ia = np.broadcast_to(A[..., :, None], A.shape + (S,)).ravel()
                ib = np.broadcast_to(B[..., None, :], B.shape[:2] + (S, S)).ravel()
            m = (ia >= 0) & (ib >= 0)
            ia_l.append(ia[m]); ib_l.append(ib[m])
        ia, ib = np.concatenate(ia_l), np.concatenate(ib_l)
        d = P[ia] - P[ib]
        dist = np.hypot(d[:, 0], d[:, 1]) + 1e-9
        m = dist < cs
        if not m.any():
            return
        ia, ib, d, dist = ia[m], ib[m], d[m], dist[m]
        for it in range(3):
            if it:
                d = P[ia] - P[ib]
                dist = np.hypot(d[:, 0], d[:, 1]) + 1e-9
            nrm = d / dist[:, None]
            pen = np.clip(cs - dist, 0, 8.0) * 0.5 * 0.8
            P[:, 0] += np.bincount(ia, nrm[:, 0] * pen, n) - np.bincount(ib, nrm[:, 0] * pen, n)
            P[:, 1] += np.bincount(ia, nrm[:, 1] * pen, n) - np.bincount(ib, nrm[:, 1] * pen, n)
        # colour wave (full circle only): freshly painted balls pass their colour to touching balls
        if self.n >= CAP:
            pa, pb = self.paint[ia] > self.t, self.paint[ib] > self.t
            roll = self.rng.random(len(ia)) < PAINT_P
            for src, dst, ok in ((ia, ib, pa & ~pb), (ib, ia, pb & ~pa)):
                sel = ok & roll & (self.c[src] != self.c[dst])
                if sel.any():
                    self.c[dst[sel]] = self.c[src[sel]]
                    self.paint[dst[sel]] = self.paint[src[sel]]
        rel = ((V[ia] - V[ib]) * nrm).sum(1)
        j = np.where(rel < 0, -(1 + 0.7) * rel * 0.5, 0.0)
        V[:, 0] += np.bincount(ia, j * nrm[:, 0], n) - np.bincount(ib, j * nrm[:, 0], n)
        V[:, 1] += np.bincount(ia, j * nrm[:, 1], n) - np.bincount(ib, j * nrm[:, 1], n)

    def walls(self):
        n = self.n
        P, V = self.p[:n], self.v[:n]
        dx, dy = P[:, 0] - CX, P[:, 1] - CY
        d = np.hypot(dx, dy) + 1e-9
        out = d > R - BR
        if out.any():
            nx, ny = dx / d, dy / d
            P[:, 0] = np.where(out, CX + nx * (R - BR), P[:, 0])
            P[:, 1] = np.where(out, CY + ny * (R - BR), P[:, 1])
            vn = V[:, 0] * nx + V[:, 1] * ny
            hit = out & (vn > 0)
            f = np.where(hit, -1.9 * vn, 0.0)
            V[:, 0] += f * nx; V[:, 1] += f * ny
            for i in np.nonzero(hit & (vn > 60))[0][:4]:
                self.events["wall"].append((self.t, float(vn[i]), float(P[i, 0])))

    # ----------------------------------------------------------------- crush
    def crush(self, idx):
        if self.t - self.last_crush_t > 0.6 or self.t - self.batch_t > (2.6 if self.n >= CAP else 1.2):   # a new closing -> a new colour
            self.batch_t = self.t
            self.batch_new = True
            self.colour_idx = (self.colour_idx + 1 + int(self.rng.integers(0, 3))) % len(PALETTE)
        self.last_crush_t = self.t
        ci = self.colour_idx
        full = self.n >= CAP
        for i in idx:
            x, y = self.p[i]
            self.fx.append((self.t, float(x), float(y), PALETTE[self.c[i]], "small" if full else "burst"))
            self.events["crush"].append((self.t, float(x), full))
        pts = [tuple(self.p[i]) for i in idx]
        self._remove(np.array(idx))
        mult = 1 if full else (3 if self.colour_idx_first() else 4)
        for (x, y) in pts:
            # the new balls pop out just outside the arms' reach, in the crush direction
            ux, uy = x - CX, y - CY
            dd = math.hypot(ux, uy) + 1e-9
            ux, uy = ux / dd, uy / dd
            rr = SPAWN_R
            arms = self.arms(self.t)
            while rr < R - 2 * BR and any(math.hypot(CX + ux * rr - ax, CY + uy * rr - ay) < ARM_A + BR + ARM_TH / 2
                                          for ax, ay, _, _ in arms):
                rr += 4
            bx, by = CX + ux * rr, CY + uy * rr
            if full:                                  # whole batch grows one blob of the new colour
                if self.batch_pt is None or self.batch_new:
                    self.batch_pt = (bx, by); self.batch_new = False; self.batch_k = 0
                self.batch_k += 1
                rad = BR * 1.6 * math.sqrt(self.batch_k)
                ang = self.rng.uniform(0, 2 * math.pi)
                bx = self.batch_pt[0] + rad * math.cos(ang) * 0.5
                by = self.batch_pt[1] + rad * math.sin(ang) * 0.5
            for k in range(mult):
                if self.n >= CAP + 50 or (k > 0 and self.n >= CAP):
                    break
                ang = self.rng.uniform(0, 2 * math.pi)
                off = BR * 1.2 * (k > 0)
                self._add(bx + off * math.cos(ang), by + off * math.sin(ang), ci,
                          math.atan2(uy, ux) + self.rng.uniform(-0.45, 0.45), V0 * 1.2)
                self.events["spawn"].append((self.t + 0.02 * k, ci, bx))
            self.fx.append((self.t, bx, by, PALETTE[ci], "pop"))

    def colour_idx_first(self):
        return len(self.events["crush"]) <= 1

    def lens_overflow(self):
        """Balls trapped in the lens between the two arms that already touch both sides (pinched),
        or that were pushed deep into an arm by the crowd."""
        (c1x, c1y, _, _), (c2x, c2y, _, _) = self.arms(self.t)
        n = self.n
        P = self.p[:n]
        a = ARM_A - ARM_TH / 2
        d1 = np.hypot(P[:, 0] - c1x, P[:, 1] - c1y); d2 = np.hypot(P[:, 0] - c2x, P[:, 1] - c2y)
        pinch = (d1 < a) & (d2 < a) & (a - d1 < BR * 1.05) & (a - d2 < BR * 1.05)
        return np.nonzero(pinch & (self.immune[:n] < self.t))[0]

    # ------------------------------------------------------------------ step
    def step(self, dt):
        self.t += dt
        n = self.n
        self.p[:n] += self.v[:n] * dt
        self.walls()
        self.collide_balls()
        sq = self.collide_obstacles()
        n = self.n
        self.squeeze[:n] = np.where(sq, self.squeeze[:n] + 1, np.maximum(0, self.squeeze[:n] - 1))
        hit = np.nonzero((self.squeeze[:n] >= 3) & (self.immune[:n] < self.t))[0]
        hit = np.union1d(hit, self.lens_overflow())
        if len(hit):
            if self.n >= CAP:                   # full circle: keep it a steady trickle, not a blizzard
                if self.t - self.last_crush_t > 0.05:
                    self.crush([int(i) for i in hit[:2]])
            else:
                self.crush([int(i) for i in hit[:16]])
        n = self.n
        sp = np.hypot(self.v[:n, 0], self.v[:n, 1]) + 1e-9
        target = V0 * max(0.12, 1 - (n / CAP) ** 3)      # a full circle settles into a slow, packed flow
        k = 1 + 0.6 * dt * (target / sp - 1)
        self.v[:n] *= np.clip(k, 0.9, 1.1)[:, None]
        over = sp > 700
        if over.any():
            self.v[:n][over] *= (700 / sp[over])[:, None]


def run(seed, record=False):
    a = Arena(seed)
    frames = []
    dt = 1 / FPS / SUB
    nf = int(DURATION * FPS)
    for fi in range(nf):
        for _ in range(SUB):
            a.step(dt)
        if record:
            frames.append((a.p[:a.n].copy(), a.c[:a.n].copy(), a.born[:a.n].copy(), a.t))
    return a, frames


def summary(a):
    cr = a.events["crush"]
    first = cr[0][0] if cr else None
    full_t = next((t for t, x, f in cr if f), None)
    return dict(first=first, crushes=len(cr), full_t=full_t, n=a.n)


# ============================================================================ render
def mul(c, a):
    return tuple(max(0, min(255, int(v * a))) for v in c)


def mix_c(c, a):
    """colour fading toward white-hot -> colour, never darker than mid"""
    return tuple(int(v * (0.5 + 0.5 * a)) for v in c)


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


_spr = {}


def sprite(ci, size):
    key = (ci, size)
    if key not in _spr:
        base = _spr.get((ci, 0))
        if base is None:
            S = 160
            y, x = np.mgrid[0:S, 0:S]
            nx, ny = (x - S / 2 + 0.5) / (S / 2), (y - S / 2 + 0.5) / (S / 2)
            rr = np.hypot(nx, ny)
            nz = np.sqrt(np.clip(1 - rr ** 2, 0, 1))
            lam = np.clip(-0.45 * nx - 0.6 * ny + 0.66 * nz, 0, 1)
            col = np.array(PALETTE[ci], float)
            rgb = col[None, None] * (0.35 + 0.8 * lam)[..., None]
            spec = np.clip((-0.4 * nx - 0.62 * ny + 0.68 * nz - 0.88) / 0.12, 0, 1) ** 1.5
            rgb = rgb + 255 * 0.75 * spec[..., None]
            rim = np.clip((rr - 0.8) / 0.2, 0, 1)
            rgb = rgb * (1 - 0.45 * rim[..., None])
            alpha = np.clip((1 - rr) * (S / 2) / 1.5, 0, 1)
            base = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8), "RGBA")
            _spr[(ci, 0)] = base
        sp = base.resize((size, size), Image.LANCZOS)
        _spr[key] = (sp.convert("RGB"), sp.getchannel("A"))
    return _spr[key]


ARM_COL, ARM_DARK, ARM_HI = (128, 128, 136), (72, 72, 80), (175, 175, 184)


class Renderer:
    def __init__(self, arena, frames):
        self.a, self.frames = arena, frames
        self.fx = arena.fx
        img = Image.new("RGB", (W, H), (0, 0, 0))
        d = ImageDraw.Draw(img)
        d.ellipse((CX - R - 3, CY - R - 3, CX + R + 3, CY + R + 3), outline=(245, 245, 250), width=4)
        self.base = img
        rng = np.random.default_rng(3)
        self.spark_dirs = rng.uniform(0, 2 * np.pi, (64, 14))
        self.spark_sp = rng.uniform(120, 420, (64, 14))

    def _arm(self, d, cx, cy, b0, layer):
        bb = (cx - ARM_A - ARM_TH / 2, cy - ARM_A - ARM_TH / 2, cx + ARM_A + ARM_TH / 2, cy + ARM_A + ARM_TH / 2)
        a0, a1 = math.degrees(b0), math.degrees(b0 + math.pi)
        ends = [(cx + ARM_A * math.cos(b), cy + ARM_A * math.sin(b)) for b in (b0, b0 + math.pi)]
        if layer == 0:
            bb2 = (bb[0] - 2, bb[1] - 2, bb[2] + 2, bb[3] + 2)
            d.arc(bb2, a0, a1, fill=ARM_DARK, width=int(ARM_TH + 4))
            for ex, ey in ends:
                r = ARM_TH / 2 + 2
                d.ellipse((ex - r, ey - r, ex + r, ey + r), fill=ARM_DARK)
        else:
            d.arc(bb, a0, a1, fill=ARM_COL, width=int(ARM_TH))
            for ex, ey in ends:
                r = ARM_TH / 2
                d.ellipse((ex - r, ey - r, ex + r, ey + r), fill=ARM_COL)
            d.arc((bb[0] + 4, bb[1] + 4, bb[2] - 4, bb[3] - 4), a0 + 3, a1 - 3, fill=ARM_HI, width=3)
            for k in range(1, 12):                      # rivets
                b = b0 + math.pi * k / 12
                x, y = cx + ARM_A * math.cos(b), cy + ARM_A * math.sin(b)
                d.ellipse((x - 1.8, y - 1.8, x + 1.8, y + 1.8), fill=ARM_DARK)

    def _gear(self, d, ang):
        pts = []
        teeth = 12
        for j in range(teeth * 2):
            r = GEAR_R + 6 if j % 2 == 0 else GEAR_R - 1
            for da in (-0.32, 0.32):
                b = ang + (j + da) * math.pi / teeth
                pts.append((CX + r * math.cos(b), CY + r * math.sin(b)))
        d.polygon(pts, fill=(205, 205, 212), outline=(120, 120, 128))
        d.ellipse((CX - 13, CY - 13, CX + 13, CY + 13), fill=(150, 150, 158), outline=(95, 95, 104), width=3)
        d.ellipse((CX - 5, CY - 5, CX + 5, CY + 5), fill=(70, 70, 78))

    def render(self, fi):
        pos, cols, born, t = self.frames[fi]
        img = self.base.copy()
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        arms = self.a.arms(t)
        size0 = int(2 * BR + 1)
        for (x, y), ci, b in zip(pos, cols, born):
            age = t - b
            size = size0
            if age < 0.25:
                s = ease_out(age / 0.16) * (1 + 0.25 * math.sin(math.pi * min(1, age / 0.25)))
                size = max(3, int(size0 * s))
            rgb, m = sprite(int(ci), size)
            img.paste(rgb, (int(x - size / 2), int(y - size / 2)), m)
        for layer in (0, 1):
            for cx, cy, b0, om in arms:
                self._arm(d, cx, cy, b0, layer)
        self._gear(d, OMEGA * t * 0.7)
        # crush effects
        for k, (t0, x, y, rgb, kind) in enumerate(self.fx):
            age = t - t0
            if age < 0 or age > 0.7:
                continue
            if kind == "small":
                if age < 0.3:
                    rad = 6 + 26 * ease_out(age / 0.3)
                    a = 1 - age / 0.3
                    g.ellipse(((x - rad) / 2, (y - rad) / 2, (x + rad) / 2, (y + rad) / 2), outline=mul(rgb, a * 0.8), width=2)
                continue
            if kind == "burst":
                for ring in range(3):
                    ra = age - ring * 0.07
                    if ra <= 0 or ra > 0.45:
                        continue
                    rad = 8 + 55 * ease_out(ra / 0.45)
                    a = 1 - ra / 0.45
                    g.ellipse(((x - rad) / 2, (y - rad) / 2, (x + rad) / 2, (y + rad) / 2), outline=mul(rgb, a), width=4)
                if age < 0.55:
                    dirs, sps = self.spark_dirs[k % 64], self.spark_sp[k % 64]
                    dist = sps * (1 - math.exp(-age / 0.15)) * 0.15
                    a = 1 - age / 0.55
                    for dd, ds in zip(dirs, dist):
                        sx, sy = x + ds * math.cos(dd), y + ds * math.sin(dd)
                        g.ellipse((sx / 2 - 1.5, sy / 2 - 1.5, sx / 2 + 1.5, sy / 2 + 1.5), fill=mul(rgb, a))
                        d.ellipse((sx - 1.5, sy - 1.5, sx + 1.5, sy + 1.5), fill=mix_c(rgb, a))
                if age < 0.15:
                    rad = 30 * (1 - age / 0.15) + 10
                    g.ellipse(((x - rad) / 2, (y - rad) / 2, (x + rad) / 2, (y + rad) / 2), fill=mul(rgb, 0.45 * (1 - age / 0.15)))
            elif kind == "pop" and age < 0.3:
                rad = 14 + 40 * ease_out(age / 0.3)
                a = 1 - age / 0.3
                g.ellipse(((x - rad) / 2, (y - rad) / 2, (x + rad) / 2, (y + rad) / 2), outline=mul(rgb, a), width=3)
        glow = glow.filter(ImageFilter.GaussianBlur(6)).resize((W, H), Image.BILINEAR)
        img = ImageChops.add(img, glow)
        # loop-friendly fade at the very end
        tail = DURATION - t
        if tail < 0.5:
            img = Image.blend(Image.new("RGB", (W, H)), img, max(0.0, tail / 0.5))
        return img.tobytes()


# ============================================================================= audio
SR = audio.SR


def click(f, dur=0.035, seed=0, bright=1.0):
    """hard little 'tock': damped partials + a noise transient"""
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.008)
         + 0.6 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.005)
         + 0.35 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.003) * bright)
    nz = rng.standard_normal(n) * np.exp(-t / 0.0015) * 0.6
    return (s + nz).astype(np.float32)


def crunch(dur=0.32, seed=0):
    """crushing: a dense crackle of tiny grains, then a soft low thump"""
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    out = np.zeros(n, np.float32)
    for _ in range(70):
        i = int(rng.uniform(0, 0.75) ** 1.6 * n)
        g = click(rng.uniform(1800, 5200), 0.012, int(rng.integers(1e6)), 1.4) * rng.uniform(0.2, 0.7)
        m = min(len(g), n - i)
        out[i:i + m] += g[:m]
    t = np.arange(n) / SR
    out *= np.exp(-t / (dur * 0.45))
    th = audio.thud(0.25, 140, 55)
    m = min(n, len(th))
    out[:m] += th[:m] * 0.5
    return out


def pop(f):
    n = int(SR * 0.07)
    t = np.arange(n) / SR
    ff = f * (1 + 0.8 * t / 0.07)
    return (np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t / 0.018) * np.minimum(1, t / 0.001)).astype(np.float32)


def thin(ev, gap):
    out, last = [], -9
    for e in ev:
        if e[0] - last >= gap:
            out.append(e); last = e[0]
    return out


def build_audio(a, total):
    rng = np.random.default_rng(5)
    mix = audio.Mix(total + 1)
    ev = a.events
    for (t, vn, x) in thin(ev["wall"], 0.07):
        mix.add(t, click(rng.uniform(2300, 2700), seed=int(rng.integers(1e6))), 0.10 * min(1.5, vn / 200), (x - CX) / R * 0.7)
    for (t, vn, x) in thin(ev["arm"], 0.06):
        mix.add(t, click(rng.uniform(900, 1100), 0.05, int(rng.integers(1e6)), 0.6), 0.12 * min(1.5, vn / 200), (x - CX) / R * 0.7)
    growth = [e for e in ev["crush"] if not e[2]]
    full = [e for e in ev["crush"] if e[2]]
    for k, (t, x, _) in enumerate(thin(growth, 0.22)):
        mix.add(t, crunch(0.3, k), 0.5, (x - CX) / R * 0.6)
    for k, (t, x, _) in enumerate(thin(full, 0.16)):
        mix.add(t, crunch(0.14, 100 + k), 0.16, (x - CX) / R * 0.6)
    for (t, ci, x) in thin(ev["spawn"], 0.04):
        mix.add(t + 0.03, pop(700 + 90 * ci), 0.16, (x - CX) / R * 0.6)
    out = mix.buf[: int(SR * total)]
    out = np.tanh(out * 1.4) / np.tanh(1.4)
    fade = int(SR * 0.4)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    out *= 0.70 / max(1e-6, np.abs(out).max())
    return out


SEED = 0
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")
VIDEO_ID = "06_crusher"


def main():
    if "--seeds" in sys.argv:
        from multiprocessing import Pool
        k = int(sys.argv[sys.argv.index("--seeds") + 1])
        global DURATION
        with Pool(4) as p:
            for s, r in p.imap(_ev, range(k)):
                print(s, r, flush=True)
        return
    os.makedirs(OUT, exist_ok=True)
    t0 = time.time()
    a, frames = run(SEED, record=True)
    print("sim", f"{time.time() - t0:.0f}s", summary(a), flush=True)
    r = Renderer(a, frames)
    n = len(frames)
    if "--stills" in sys.argv:
        for name, v in (("a", 1.0), ("b", 5.0), ("c", 10.0), ("d", 16.0), ("e", 22.0), ("f", 30.0), ("g", 40.0)):
            Image.frombytes("RGB", (W, H), r.render(min(n - 1, int(v * FPS)))).save(f"{OUT}/still_{name}.png")
        return
    total = n / FPS
    wav = f"{OUT}/{VIDEO_ID}.wav"
    audio.write_wav(wav, build_audio(a, total))
    mp4 = f"{OUT}/{VIDEO_ID}.mp4"
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", mp4]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    for fi in range(n):
        ff.stdin.write(r.render(fi))
        if fi % 300 == 0:
            print(f"frame {fi}/{n} {time.time() - t0:.0f}s", flush=True)
    ff.stdin.close(); ff.wait(); os.remove(wav)
    print("done ->", mp4)


def _ev(seed):
    a, _ = run(seed)
    return seed, summary(a)


if __name__ == "__main__":
    main()
