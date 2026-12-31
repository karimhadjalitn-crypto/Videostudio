"""Satisfying "crusher" arena.

A gear sits in the middle of a circle.  Two hook-shaped arms (half circles) hang on the gear and turn
in opposite directions like scissors: they meet and close into a ring, then part again so the ring
becomes a shrinking lens that pinches at the gear.  Balls caught there are pressed together, melt into
one white-hot ball, burst into shards - and a cluster of new balls in a fresh colour pops out behind
the arms.  1 -> 3 -> 12 -> ... until the circle is full; then every crush releases a colour wave.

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
BR = 18.0                       # ball radius (reference look: big, glossy)
HARD_CAP = 1100                  # beyond this the circle is simply jammed solid
MAXPUSH = 2.0                   # max px a ball is pushed by its neighbours per iteration
FORCE_MAX = 10                   # really-squeezed balls that must go this very step
MAX_GROUP = 8                   # balls the press can take in one stroke
FULL_N = 380                    # this many balls = brim-full: pressure builds, 4 s later it bursts
CAP = 700                       # balls when the circle is "full"
V0 = 150.0                       # floating speed
ARM_A = 0.36 * R                # radius of each hook (half circle through the pivot)
ARM_TH = 22.0
GEAR_R = 34.0
OMEGA = 2.4                     # rad/s, each arm (opposite directions)



CRUSH_T = 0.34                  # press + melt time before the burst
N0 = 1                          # balls at the start
SOFT = 0.93                     # balls may overlap: they only push each other once closer than 80 % of a diameter
COVER_FULL = 0.93               # share of the circle that must be covered before it counts as brim-full
PRESS = 2.6                     # seconds of over-full pressure before everything bursts (machine keeps running)
PAINT_T = 1.3                   # full circle: how long a fresh colour keeps spreading
PAINT_P = 0.05

PALETTE = [(0, 110, 255), (255, 225, 0), (165, 40, 255), (0, 225, 70), (255, 25, 55), (0, 225, 255),
           (255, 120, 0), (255, 30, 190), (160, 255, 0), (0, 235, 170)]

_G = 34
COV_TOT = sum(1 for i in range(int(2 * R // _G) + 1) for j in range(int(2 * R // _G) + 1)
              if math.hypot((i + .5) * _G - R, (j + .5) * _G - R) < R - _G / 2)


class Arena:
    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        cap = HARD_CAP + 200
        self.p = np.zeros((cap, 2)); self.v = np.zeros((cap, 2))
        self.c = np.zeros(cap, int); self.born = np.zeros(cap); self.lasth = np.full(cap, -9.0); self.sqa = np.zeros(cap); self.sqd = np.zeros(cap); self.sqt = np.full(cap, -9.0); self.paint = np.zeros(cap)
        self.side = np.ones((cap, 2))          # which side of each arm a ball is on (+1 outside, -1 inside)
        self.n = 0
        self.t = 0.0
        self.th_t = [0.0]; self.th_v = [0.0]; self.rate = 1.0
        self.colour_idx = 0
        self.groups = []                # crush groups (dicts), also used by the renderer
        self.open_group = None
        self.exploded = False
        self.resid = np.zeros(0, bool)
        self.explode_at = None
        self.sq_hit = np.zeros(0, int)
        self.lane = 0
        self.active = []
        self.events = {"wall": [], "arm": [], "crush": [], "spawn": []}
        self.nh = []
        self.hits = []                  # every single impact: (t, kind, speed[], x[], colour[])
        self.phase0 = self.rng.uniform(0, 2 * math.pi)
        ux0, uy0, _ = self.lens_axis(0.0)
        self._add(CX + ux0 * 105, CY + uy0 * 105, 0, self.rng.uniform(0, 2 * math.pi), 70.0)
        self.born[0] = -1.0
        ux, uy, _ = self.lens_axis(0.0)
        for k in range(1, N0):                       # many balls drifting around from the very first frame, some right in the pliers' mouth
            for _ in range(80):
                if k <= 9:
                    dd = self.rng.uniform(70, 150); aa = math.atan2(uy, ux) + self.rng.uniform(-0.45, 0.45)
                    x, y = CX + dd * math.cos(aa), CY + dd * math.sin(aa)
                else:
                    a = self.rng.uniform(0, 2 * math.pi); d = self.rng.uniform(0.18, 0.88) * R
                    x, y = CX + d * math.cos(a), CY + d * math.sin(a)
                if all(math.hypot(x - self.p[j, 0], y - self.p[j, 1]) > 2.4 * BR for j in range(self.n)):
                    break
            self._add(x, y, k % len(PALETTE), self.rng.uniform(0, 2 * math.pi))
            self.born[self.n - 1] = -1.0

    def _add(self, x, y, ci, ang, sp=V0):
        i = self.n
        self.p[i] = (x, y); self.v[i] = (sp * math.cos(ang), sp * math.sin(ang))
        self.c[i] = ci; self.born[i] = self.t; self.lasth[i] = -9.0; self.sqa[i] = 0.0; self.sqt[i] = -9.0
        self.paint[i] = self.t + PAINT_T if self.n >= CAP * 0.97 else 0.0
        if hasattr(self, "phase0"):
            for k, (ax, ay, _, _) in enumerate(self.arms(self.t)):
                self.side[i, k] = 1.0 if math.hypot(x - ax, y - ay) > ARM_A else -1.0
        self.n += 1

    def _remove(self, idx):
        keep = np.ones(self.n, bool); keep[idx] = False
        m = int(keep.sum())
        for arr in (self.p, self.v, self.c, self.born, self.paint, self.side, self.lasth, self.sqa, self.sqd, self.sqt):
            arr[:m] = arr[:self.n][keep]
        self.n = m

    def _squash(self, idx, sp):
        """jelly: an impact squashes the ball along its line of flight, then it wobbles back"""
        self.sqa[idx] = np.minimum(0.24, 0.05 + sp / 1500.0)
        self.sqd[idx] = np.arctan2(self.v[idx, 1], self.v[idx, 0])
        self.sqt[idx] = self.t

    def _hit(self, idx, sp, kind, gap=0.022, thr=20.0):
        """log an impact for the sound track: every ball that strikes something, no matter how often per second"""
        if len(idx) == 0:
            return
        ok = (sp > thr) & (self.t - self.lasth[idx] >= gap)
        if not ok.any():
            return
        idx = idx[ok]
        self.lasth[idx] = self.t
        self._squash(idx, sp[ok])
        self.hits.append((self.t, kind, sp[ok].astype(np.float32), self.p[idx, 0].astype(np.float32), self.c[idx].copy()))

    # ------------------------------------------------------------------ arms
    def theta(self, t):
        """arm angle parameter: the pliers slow down as the circle fills, and lock when it is about to burst."""
        if t >= self.th_t[-1]:
            return self.th_v[-1] + self.rate * (t - self.th_t[-1])
        return float(np.interp(t, self.th_t, self.th_v))

    def arms(self, t):
        """(centre x, y, start angle, omega) of each half-circle arm; arc covers [b0, b0 + pi]."""
        th = self.theta(t)
        f1 = self.phase0 + OMEGA * th
        f2 = self.phase0 - OMEGA * th
        out = []
        for f, om, side in ((f1, OMEGA, 1), (f2, -OMEGA, 0)):
            cx, cy = CX + ARM_A * math.cos(f), CY + ARM_A * math.sin(f)
            b0 = f + math.pi if side else f            # arm 1: pivot -> far point, arm 2: far point -> pivot
            out.append((cx, cy, b0, om * self.rate))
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
        self._arms_pass()
        self._gear_pass()
        self._arms_pass()
        self._gear_pass()
        self._arms_pass(final=True)

    def _arms_pass(self, final=False):
        n = self.n
        P, V = self.p[:n], self.v[:n]
        reach = BR + ARM_TH / 2
        for k, (cx, cy, b0, om) in enumerate(self.arms(self.t)):
            dx, dy = P[:, 0] - cx, P[:, 1] - cy
            d = np.hypot(dx, dy) + 1e-9
            rx, ry = dx / d, dy / d
            inspan = np.mod(np.arctan2(dy, dx) - b0, 2 * np.pi) <= math.pi
            side = self.side[:n, k]
            # along the arc a ball can never pass through: it stays on the side it came from
            pen_arc = reach - side * (d - ARM_A)
            fresh = (self.t - self.born[:n]) < 0.3            # balls sliding out from under the gear pass through
            m_arc = inspan & (pen_arc > 0) & ~fresh
            # rounded ends: ordinary circle contact
            px, py, nx, ny, pen_cap = self._arm_contact(P, cx, cy, b0)
            m_cap = ~inspan & (pen_cap > 0) & ~fresh
            nx = np.where(m_arc, side * rx, nx); ny = np.where(m_arc, side * ry, ny)
            pen = np.where(m_arc, pen_arc, np.where(m_cap, pen_cap, 0.0))
            m = m_arc | m_cap
            # contact point on the arm centre line (for the arm's surface velocity)
            px = np.where(m_arc, cx + ARM_A * rx, px); py = np.where(m_arc, cy + ARM_A * ry, py)
            if m.any():
                P[:, 0] += nx * pen; P[:, 1] += ny * pen
                sx, sy = -om * (py - CY), om * (px - CX)
                rvx, rvy = V[:, 0] - sx, V[:, 1] - sy
                vn = rvx * nx + rvy * ny
                hit = m & (vn < 0)
                f = np.where(hit, -1.7 * vn, 0.0)
                V[:, 0] += f * nx; V[:, 1] += f * ny
                hi = np.nonzero(hit)[0]
                self._hit(hi, -vn[hi], 1)
            if final:                                   # what is still overlapping after all passes = really squeezed
                res = m_arc & (pen_arc > 0.7 * reach) & (side < 0)
                self.resid = res if k == 0 else (self.resid | res)
            # update the remembered side only where the ball is clear of the arc
            d2 = np.hypot(P[:, 0] - cx, P[:, 1] - cy)
            inspan2 = np.mod(np.arctan2(P[:, 1] - cy, P[:, 0] - cx) - b0, 2 * np.pi) <= math.pi
            # the side only ever changes while a ball is beyond an arm's end - never along the arc itself
            fresh2 = (self.t - self.born[:n]) < 0.4
            self.side[:n, k] = np.where(~inspan2 | fresh2, np.where(d2 > ARM_A, 1.0, -1.0), side)

    def _gear_pass(self):
        n = self.n
        P, V = self.p[:n], self.v[:n]
        dx, dy = P[:, 0] - CX, P[:, 1] - CY
        d = np.hypot(dx, dy) + 1e-9
        pen = BR + GEAR_R - d
        m = (pen > 0) & (self.t - self.born[:n] > 0.3)
        if m.any():
            nx, ny = dx / d, dy / d
            pp = np.where(m, pen, 0.0)
            P[:, 0] += nx * pp; P[:, 1] += ny * pp
            vn = V[:, 0] * nx + V[:, 1] * ny
            f = np.where(m & (vn < 0), -1.7 * vn, 0.0)
            V[:, 0] += f * nx; V[:, 1] += f * ny
            hi = np.nonzero(m & (vn < 0))[0]
            self._hit(hi, -vn[hi], 2)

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
        SD = 2 * BR * (1.0 - (0.0 if self.explode_at is None else 0.24 * min(1.0, (self.t - (self.explode_at - PRESS)) / (PRESS * 0.7))))     # crowded: balls may squash into each other
        m = dist < SD
        if not m.any():
            return
        ia, ib, d, dist = ia[m], ib[m], d[m], dist[m]
        for it in range(3):
            if it:
                d = P[ia] - P[ib]
                dist = np.hypot(d[:, 0], d[:, 1]) + 1e-9
            nrm = d / dist[:, None]
            pen = np.clip(SD - dist, 0, 8.0) * 0.5 * 0.8
            sx = np.bincount(ia, nrm[:, 0] * pen, n) - np.bincount(ib, nrm[:, 0] * pen, n)
            sy = np.bincount(ia, nrm[:, 1] * pen, n) - np.bincount(ib, nrm[:, 1] * pen, n)
            sm = np.hypot(sx, sy) + 1e-9
            kk = np.minimum(1.0, MAXPUSH / sm)          # a crowd may squeeze a ball, never shove it through an arm
            P[:, 0] += sx * kk; P[:, 1] += sy * kk
        # colour wave (full circle only): freshly painted balls pass their colour to touching balls
        if self.n >= CAP * 0.97:
            pa, pb = self.paint[ia] > self.t, self.paint[ib] > self.t
            roll = self.rng.random(len(ia)) < PAINT_P
            for src, dst, ok in ((ia, ib, pa & ~pb), (ib, ia, pb & ~pa)):
                sel = ok & roll & (self.c[src] != self.c[dst])
                if sel.any():
                    self.c[dst[sel]] = self.c[src[sel]]
                    self.paint[dst[sel]] = self.paint[src[sel]]
        rel = ((V[ia] - V[ib]) * nrm).sum(1)
        j = np.where(rel < 0, -(1 + 0.78) * rel * 0.5, 0.0)
        V[:, 0] += np.bincount(ia, j * nrm[:, 0], n) - np.bincount(ib, j * nrm[:, 0], n)
        V[:, 1] += np.bincount(ia, j * nrm[:, 1], n) - np.bincount(ib, j * nrm[:, 1], n)
        ap = np.nonzero(rel < -25.0)[0]
        if len(ap):
            okp = ((self.t - self.lasth[ia[ap]]) >= 0.022) & ((self.t - self.lasth[ib[ap]]) >= 0.022)
            ap = ap[okp]
            if len(ap):
                spd = -rel[ap]
                self.lasth[ia[ap]] = self.t; self.lasth[ib[ap]] = self.t
                self._squash(ia[ap], spd); self._squash(ib[ap], spd)
                self.hits.append((self.t, 3, spd.astype(np.float32), self.p[ia[ap], 0].astype(np.float32), self.c[ia[ap]].copy()))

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
            hi = np.nonzero(hit)[0]
            self._hit(hi, vn[hi], 0)

    def cap_now(self):
        return HARD_CAP

    def explode(self):
        self.exploded = True
        n = self.n
        dx, dy = self.p[:n, 0] - CX, self.p[:n, 1] - CY
        d = np.hypot(dx, dy) + 1e-9
        sp = 260 + 700 * (d / R) + self.rng.uniform(0, 220, n)
        sw = self.rng.uniform(-0.25, 0.25, n)
        ux, uy = dx / d, dy / d
        self.v[:n, 0] = sp * (ux * np.cos(sw) - uy * np.sin(sw))
        self.v[:n, 1] = sp * (ux * np.sin(sw) + uy * np.cos(sw))
        self.events["explode"] = self.t

    def clamp(self):
        n = self.n
        dx, dy = self.p[:n, 0] - CX, self.p[:n, 1] - CY
        d = np.hypot(dx, dy) + 1e-9
        k = np.minimum(1.0, (R - BR) / d)
        self.p[:n, 0] = CX + dx * k; self.p[:n, 1] = CY + dy * k

    def lens_axis(self, t):
        (c1x, c1y, _, _), (c2x, c2y, _, _) = self.arms(t)
        ux, uy = (c1x + c2x) / 2 - CX, (c1y + c2y) / 2 - CY
        L = math.hypot(ux, uy) + 1e-9
        return ux / L, uy / L, 2 * L                 # unit axis and |Q - P| (lens length)

    def pinch_point(self, t):
        ux, uy, _ = self.lens_axis(t)
        return CX + ux * (GEAR_R + BR * 0.95), CY + uy * (GEAR_R + BR * 0.95)

    def pinched(self):
        """Only balls trapped in the closing lens AND pressed into the corner at the gear get crushed."""
        (c1x, c1y, _, _), (c2x, c2y, _, _) = self.arms(self.t)
        n = self.n
        P = self.p[:n]
        a = ARM_A - ARM_TH / 2 + BR * 0.5
        d1 = np.hypot(P[:, 0] - c1x, P[:, 1] - c1y); d2 = np.hypot(P[:, 0] - c2x, P[:, 1] - c2y)
        inlens = (d1 < a) & (d2 < a)
        if not inlens.any() and not self.resid.any():
            self.sq_hit = np.zeros(0, int)
            self.nres = 0
            return np.zeros(0, int)
        ux, uy, L = self.lens_axis(self.t)
        dp = np.hypot(P[:, 0] - CX, P[:, 1] - CY)
        corner = dp < GEAR_R + BR * 2.6
        closing = L < GEAR_R + BR * 2.6                # lens nearly shut: whatever is left gets crushed
        sq = np.zeros(n, bool)
        if len(self.resid) == n:
            sq = self.resid.copy()
        self.sq_hit = np.nonzero(sq)[0]
        if len(self.resid) == n:
            self.nres = int(sq.sum())
        return np.nonzero((inlens & (corner | closing)) | sq)[0]

    # ----------------------------------------------------------------- crush
    def crush(self, idx, force=False):
        g = self.open_group
        if not force:
            if g is not None and self.t - g["t0"] <= 0.22 and len(g["members"]) >= MAX_GROUP:
                return                                      # the press only takes so many at once
            idx = idx[:max(1, MAX_GROUP - (len(g["members"]) if g is not None and self.t - g["t0"] <= 0.22 else 0))]
        if g is None or g["done"] or self.t - g["t0"] > 0.22:
            self.colour_idx = (self.colour_idx + 1 + int(self.rng.integers(0, 3))) % len(PALETTE)
            g = dict(t0=self.t, release=self.t + CRUSH_T, members=[], new=self.colour_idx, done=False,
                     first=len(self.groups) == 0)
            self.groups.append(g)
            self.open_group = g
        if force:
            g["release"] = min(g["release"], self.t)     # squeezed hard: it goes quickly, replacements follow at once
        for i in idx:
            g["members"].append((self.t, float(self.p[i, 0]), float(self.p[i, 1]), int(self.c[i])))
        self.events["crush"].append((self.t, float(self.p[idx[0], 0]), len(idx)))
        self._remove(np.array(idx))

    def release(self, g):
        """The crush is over: the same number of balls (x multiplier) is pushed out of the BACK of the gear,
        one after another, in the new colour."""
        g["done"] = True
        g["burst"] = self.pinch_point(self.t)
        k = len(g["members"])
        # every crush multiplies: k balls go in, 2-4x as many come out - the circle can only grow
        mult = 4.2 if self.n < 12 else (3.0 if self.n < 50 else (2.2 if self.n < 120 else (1.7 if self.n < 260 else 1.4)))
        pending = sum(max(0, h.get("emit_left", 0)) for h in self.groups)
        room = max(0, HARD_CAP - self.n - pending - k)
        # never fewer out than in: k come back for sure, the multiplier on top only while there is room
        g["emit_left"] = k + min(int(round(k * (mult - 1))), room)
        g["emit_t"] = self.t
        g["emit_dt"] = 0.008
        g["wait0"] = None
        g["spawn"] = self.back_point(self.t)
        self.active.append(g)

    def back_point(self, t):
        ux, uy, _ = self.lens_axis(t)
        return CX - ux * 6.0, CY - uy * 6.0, -ux, -uy

    def emit_tick(self):
        self.active = [g for g in self.active if g.get("emit_left", 0) > 0]
        for g in self.active:
            if g.get("emit_left", 0) <= 0 or self.t < g["emit_t"]:
                continue
            bx, by, dx, dy = self.back_point(self.t)
            # the exit is 52 px behind the gear centre: is there room for one more ball?
            ex, ey = CX + dx * (GEAR_R + BR + 2), CY + dy * (GEAR_R + BR + 2)
            over = 1.0
            need = (1.45 - 0.2 * over) * BR
            near = 1e9
            if self.n:
                slow = np.hypot(self.v[:self.n, 0], self.v[:self.n, 1]) < 300       # balls still flying out do not block
                if slow.any():
                    near = np.min(np.hypot(self.p[:self.n, 0][slow] - ex, self.p[:self.n, 1][slow] - ey))
            if False and near < need:
                g["wait0"] = g["wait0"] if g["wait0"] is not None else self.t
                if self.t - g["wait0"] < 0.3:
                    continue                                    # wait until the exit is clear
            g["wait0"] = None
            if self.n >= len(self.p) - 2:
                g["emit_left"] = 0
                continue
            burst = int(min(12, 1 + g["emit_left"] // 10))          # a big crush floods out faster (balls may overlap)
            for _ in range(min(burst, g["emit_left"])):
                if self.n >= len(self.p) - 2:
                    g["emit_left"] = 0
                    break
                lane = self.lane % 4 - 1.5
                self.lane += 1
                ang = math.atan2(dy, dx) + lane * 0.07 + self.rng.uniform(-0.05, 0.05)
                self._add(bx - dy * lane * BR * 1.0, by + dx * lane * BR * 1.0, g["new"], ang, 600.0 + self.rng.uniform(-60, 60))
                self.born[self.n - 1] = self.t
                self.events["spawn"].append((self.t, g["new"], bx))
                g["emit_left"] -= 1
            g["emit_t"] = self.t + g["emit_dt"]

    # ------------------------------------------------------------------ step
    def step(self, dt):
        self.t += dt
        n = self.n
        nres = getattr(self, "nres", 0)
        self.press = getattr(self, "press", 0.0) * 0.9 + 0.1 * min(1.0, nres / 4.0)
        r = 0.0 if nres > FORCE_MAX // 2 else 1.0 - 0.88 * self.press                                          # a jam slows the pliers right down: no wipes, the pack just compresses
        self.rate = r
        self.th_t.append(self.t); self.th_v.append(self.th_v[-1] + r * dt)
        self.nstep = getattr(self, "nstep", 0) + 1
        if self.explode_at is None and self.nstep % 12 == 0 and self.n >= 300:
            G = 34
            Pn = self.p[:self.n]
            ix = ((Pn[:, 0] - CX + R) // G).astype(int); iy = ((Pn[:, 1] - CY + R) // G).astype(int)
            self.cover = len(np.unique(ix * 100 + iy)) / COV_TOT
        if self.explode_at is None and (self.n >= HARD_CAP - 30 or (self.n >= 300 and getattr(self, "cover", 0) >= COVER_FULL)):
            self.explode_at = self.t + PRESS
        if not self.exploded and self.explode_at is not None and self.t >= self.explode_at:
            self.explode()
        if self.exploded:
            self.p[:n] += self.v[:n] * dt
            self.v[:n] *= 0.997
            return
        self.p[:n] += self.v[:n] * dt
        self.walls()
        self.collide_balls()
        self.collide_obstacles()
        self.clamp()
        hit = self.pinched()
        if len(self.sq_hit):                                # really squeezed: it cannot hold, it goes now
            self.nres = max(0, len(self.sq_hit) - FORCE_MAX)          # what the press could not take this step
            self.crush([int(i) for i in self.sq_hit][:FORCE_MAX], force=True)
            nr_keep = self.nres
            hit = self.pinched()                            # indices moved - look again
            self.nres = nr_keep
        if len(hit):
            dp = np.hypot(self.p[hit, 0] - CX, self.p[hit, 1] - CY)
            self.crush([int(i) for i in hit[np.argsort(dp)][:MAX_GROUP]])
        for g in self.groups[-40:]:
            if not g["done"] and self.t >= g["release"]:
                self.release(g)
        self.emit_tick()
        n = self.n
        sp = np.hypot(self.v[:n, 0], self.v[:n, 1]) + 1e-9
        target = V0 * max(0.5, 1 - min(1.0, n / CAP) ** 3)
        fill = min(1.0, n / CAP)
        k = 1 + (0.6 + 2.0 * fill ** 3) * dt * (target / sp - 1)
        self.v[:n] *= np.clip(k, 0.9, 1.1)[:, None]
        over = sp > 600
        if over.any():
            self.v[:n][over] *= (600 / sp[over])[:, None]


def run(seed, record=False):
    a = Arena(seed)
    frames = []
    dt = 1 / FPS / SUB
    while a.t < 70.0:
        for _ in range(SUB):
            a.step(dt)
        if record:
            ph = a.t - a.sqt[:a.n]
            q = a.sqa[:a.n] * np.exp(-ph / 0.13) * np.cos(2 * np.pi * 5.5 * ph)
            q[ph > 0.6] = 0.0
            frames.append((a.p[:a.n].copy(), a.c[:a.n].copy(), a.born[:a.n].copy(), a.t, q.astype(np.float32), a.sqd[:a.n].astype(np.float32)))
        a.nh.append((a.t, a.n))
        if a.explode_at is not None and a.t > a.explode_at + 1.7:
            break
    return a, frames


def summary(a):
    gs = a.groups
    full_t = next((g["t0"] for g in gs if g.get("done") and len(g["members"]) and a.n >= CAP * 0.97), None)
    return dict(first=round(gs[0]["t0"], 1) if gs else None, groups=len(gs), n=a.n,
                g_times=[round(g["t0"], 1) for g in gs[:10]], sizes=[len(g["members"]) for g in gs[:10]])


# ============================================================================ render
def mul(c, a):
    return tuple(max(0, min(255, int(v * a))) for v in c)


def mixw(c, w):
    return tuple(int(v + (255 - v) * w) for v in c)


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def ease_in(x):
    x = max(0.0, min(1.0, x))
    return x * x


_spr = {}
_jelly = {}


def ball_rgba(rgb, S=200):
    """soft, saturated gummy ball: bright body, gently darker edge, soft highlight, slightly see-through"""
    y, x = np.mgrid[0:S, 0:S]
    u = (x - S / 2 + 0.5) / (S / 2); v = (y - S / 2 + 0.5) / (S / 2)
    rr = np.hypot(u, v)
    col = np.array(rgb, float)
    shade = 1 - 0.20 * np.clip(rr, 0, 1) ** 2.4                       # soft darkening towards the rim
    body = col[None, None] * shade[..., None]
    hl = np.exp(-(((u + 0.34) / 0.36) ** 2 + ((v + 0.40) / 0.26) ** 2)) * 0.42    # soft glossy blob, top left
    body = body + (255 - body) * hl[..., None]
    rim = np.clip((rr - 0.88) / 0.12, 0, 1)
    body = body * (1 - 0.10 * rim[..., None]) + col[None, None] * 0.10 * rim[..., None]
    alpha = np.clip((1 - rr) * (S / 2) / 3.0, 0, 1) * 0.90
    return Image.fromarray(np.dstack([np.clip(body, 0, 255), alpha * 255]).astype(np.uint8), "RGBA")


def sprite(rgb, size):
    key = (rgb, size)
    if key not in _spr:
        base = _spr.get((rgb, 0))
        if base is None:
            base = ball_rgba(rgb)
            _spr[(rgb, 0)] = base
        sp = base.resize((size, size), Image.LANCZOS)
        _spr[key] = (sp.convert("RGB"), sp.getchannel("A"))
    return _spr[key]


ARM_COL, ARM_DARK, ARM_HI = (168, 168, 174), (96, 96, 104), (200, 200, 206)


class Renderer:
    def __init__(self, arena, frames):
        self.a, self.frames = arena, frames
        self.total = len(frames) / FPS
        img = Image.new("RGB", (W, H), (0, 0, 0))
        d = ImageDraw.Draw(img)
        self.base = img
        rng = np.random.default_rng(3)
        # explosion debris: ring fragments + shards
        nf = 22
        self.frag = [dict(a0=2 * math.pi * j / nf + rng.uniform(-0.05, 0.05), span=2 * math.pi / nf * rng.uniform(0.6, 0.95),
                          sp=rng.uniform(450, 900), spin=rng.uniform(-5, 5)) for j in range(nf)]
        m = 260
        self.xsh = dict(ang=rng.uniform(0, 2 * np.pi, m), r0=np.sqrt(rng.uniform(0, 1, m)) * R, sp=rng.uniform(250, 900, m),
                        size=rng.uniform(4, 11, m), rot=rng.uniform(0, 2 * np.pi, m), spin=rng.uniform(-12, 12, m),
                        life=rng.uniform(0.6, 1.5, m), white=rng.random(m) < 0.3, col=rng.integers(0, len(PALETTE), m))
        for g in arena.groups:                         # shards for each burst
            m = 22 + 7 * min(10, len(g["members"]))
            g["sh"] = dict(ang=rng.uniform(0, 2 * np.pi, m), sp=rng.uniform(70, 330, m) * (0.8 + 0.1 * min(6, len(g["members"]))),
                           size=rng.uniform(3.0, 7.5, m), rot=rng.uniform(0, 2 * np.pi, m), spin=rng.uniform(-14, 14, m),
                           life=rng.uniform(0.45, 0.95, m), white=rng.random(m) < 0.25,
                           col=[g["members"][int(rng.integers(len(g["members"])))][3] for _ in range(m)])

    def _arm(self, d, cx, cy, b0, layer):
        bb = (cx - ARM_A - ARM_TH / 2, cy - ARM_A - ARM_TH / 2, cx + ARM_A + ARM_TH / 2, cy + ARM_A + ARM_TH / 2)
        a0, a1 = math.degrees(b0), math.degrees(b0 + math.pi)
        ends = [(cx + ARM_A * math.cos(b), cy + ARM_A * math.sin(b)) for b in (b0, b0 + math.pi)]
        if layer == 0:
            bb2 = (bb[0] - 2.5, bb[1] - 2.5, bb[2] + 2.5, bb[3] + 2.5)
            d.arc(bb2, a0, a1, fill=ARM_DARK, width=int(ARM_TH + 5))
            for ex, ey in ends:
                r = ARM_TH / 2 + 2.5
                d.ellipse((ex - r, ey - r, ex + r, ey + r), fill=ARM_DARK)
        else:
            d.arc(bb, a0, a1, fill=ARM_COL, width=int(ARM_TH))
            for ex, ey in ends:
                r = ARM_TH / 2
                d.ellipse((ex - r, ey - r, ex + r, ey + r), fill=ARM_COL)
            d.arc((bb[0] + 4, bb[1] + 4, bb[2] - 4, bb[3] - 4), a0 + 3, a1 - 3, fill=ARM_HI, width=3)
            for k in range(1, 12):
                b = b0 + math.pi * k / 12
                x, y = cx + ARM_A * math.cos(b), cy + ARM_A * math.sin(b)
                d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=ARM_DARK)

    def _gear(self, d, ang):
        pts = []
        teeth = 14
        for j in range(teeth * 2):
            r = GEAR_R + 7 if j % 2 == 0 else GEAR_R - 1
            for da in (-0.3, 0.3):
                b = ang + (j + da) * math.pi / teeth
                pts.append((CX + r * math.cos(b), CY + r * math.sin(b)))
        d.polygon(pts, fill=(232, 232, 236), outline=(140, 140, 148))
        for j in range(6):
            b = ang + j * math.pi / 3
            x, y = CX + GEAR_R * 0.6 * math.cos(b), CY + GEAR_R * 0.6 * math.sin(b)
            d.ellipse((x - 4.5, y - 4.5, x + 4.5, y + 4.5), fill=(70, 70, 78))
        d.ellipse((CX - 11, CY - 11, CX + 11, CY + 11), fill=(150, 150, 158), outline=(90, 90, 98), width=3)
        d.ellipse((CX - 4, CY - 4, CX + 4, CY + 4), fill=(60, 60, 68))

    def render(self, fi):
        pos, cols, born, t, sq, sqd = self.frames[fi]
        img = self.base.copy()
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g_ = ImageDraw.Draw(glow)
        size0 = int(2 * BR + 1)
        for (x, y), ci, b, q, ad in zip(pos, cols, born, sq, sqd):
            age = t - b
            if age < 0:
                continue
            size = size0
            rgb, m = sprite(PALETTE[int(ci)], size)
            if abs(q) < 0.035:
                img.paste(rgb, (int(x - size / 2), int(y - size / 2)), m)
            else:                                       # squashed / stretched jelly ball
                qq = round(float(q) * 20) / 20
                wq, hq = max(8, int(size * (1 - qq))), max(8, int(size * (1 + 0.6 * qq)))
                deg = -math.degrees(float(ad))
                key = (PALETTE[int(ci)], wq, hq, round(deg / 6))
                if key not in _jelly:
                    big = Image.new("RGBA", (size * 2, size * 2))
                    sprt = Image.merge("RGBA", (*rgb.split(), m)).resize((wq, hq), Image.BILINEAR)
                    big.paste(sprt, (size - wq // 2, size - hq // 2))
                    big = big.rotate(deg, Image.BICUBIC, center=(size, size))
                    _jelly[key] = (big.convert("RGB"), big.getchannel("A"))
                jr, jm = _jelly[key]
                img.paste(jr, (int(x - size), int(y - size)), jm)
        EXP = self.a.explode_at
        te = t - EXP
        pres = min(1.0, max(0.0, (t - (EXP - PRESS)) / PRESS)) if te < 0 else 1.0
        if te < 0.12:
            for layer in (0, 1):
                for cx, cy, b0, om in self.a.arms(min(t, EXP)):
                    self._arm(d, cx, cy, b0, layer)
            self._gear(d, OMEGA * self.a.theta(min(t, EXP)) * 0.8)
        if te < 0:                                          # the wall: glows hotter as the pressure builds
            wob = pres ** 2 * 7.0
            rr = R + 3 + wob * math.sin(t * 47)
            col = mixw((248, 248, 252), 0) if pres == 0 else tuple(int(v) for v in (255, 250 - 90 * pres, 250 - 170 * pres))
            d.ellipse((CX - rr, CY - rr, CX + rr, CY + rr), outline=col, width=int(4 + 3 * pres))
            if pres > 0:
                g_.ellipse(((CX - rr) / 2, (CY - rr) / 2, (CX + rr) / 2, (CY + rr) / 2), outline=mul((255, 120, 60), pres * (0.6 + 0.4 * math.sin(t * 20))), width=int(3 + 6 * pres))
        else:                                               # ring shatters into flying fragments
            for f in self.frag:
                if te > 1.3:
                    break
                a = max(0.0, 1 - te / 1.3)
                mid = f["a0"] + f["span"] / 2
                dist = f["sp"] * (1 - math.exp(-te / 0.5)) * 0.5
                ox, oy = dist * math.cos(mid), dist * math.sin(mid)
                rot = f["spin"] * te * 0.3
                pts = []
                for q in range(7):
                    b = f["a0"] + f["span"] * q / 6
                    x, y = CX + (R + 3) * math.cos(b), CY + (R + 3) * math.sin(b)
                    mx, my = CX + (R + 3) * math.cos(mid), CY + (R + 3) * math.sin(mid)
                    x, y = mx + (x - mx) * math.cos(rot) - (y - my) * math.sin(rot), my + (x - mx) * math.sin(rot) + (y - my) * math.cos(rot)
                    pts.append((x + ox, y + oy))
                d.line(pts, fill=mul((255, 240, 220), a), width=5)
                g_.line([(x / 2, y / 2) for x, y in pts], fill=mul((255, 150, 80), a), width=4)
            sh = self.xsh
            for j in range(len(sh["ang"])):
                life = sh["life"][j]
                if te > life:
                    continue
                ang = sh["ang"][j]
                dist = sh["r0"][j] + sh["sp"][j] * 0.5 * (1 - math.exp(-te / 0.5))
                x, y = CX + dist * math.cos(ang), CY + dist * math.sin(ang)
                a = (1 - te / life) ** 0.6
                sz = sh["size"][j] * (0.6 + 0.4 * a)
                rot = sh["rot"][j] + sh["spin"][j] * te
                tri = [(x + sz * math.cos(rot + q * 2.1), y + sz * math.sin(rot + q * 2.1)) for q in range(3)]
                col = (255, 255, 235) if sh["white"][j] else mixw(PALETTE[int(sh["col"][j])], 0.1)
                d.polygon(tri, fill=mul(col, 0.35 + 0.65 * a))
                g_.ellipse(((x - sz) / 2, (y - sz) / 2, (x + sz) / 2, (y + sz) / 2), fill=mul(col, 0.6 * a))
            if te < 0.7:                                    # shock wave
                rad = R * (1 + 1.4 * ease_out(te / 0.7))
                a = 1 - te / 0.7
                g_.ellipse(((CX - rad) / 2, (CY - rad) / 2, (CX + rad) / 2, (CY + rad) / 2), outline=mul((255, 230, 200), a), width=int(10 * a) + 2)
        # balls being crushed: pressed together into the gear corner, melting white-hot
        for g in self.a.groups:
            if not (g["t0"] <= t < g["release"] + 1.8):
                continue
            px, py = self.a.pinch_point(min(t, g["release"]))
            if t < g["release"]:
                k = (t - g["t0"]) / CRUSH_T
                for (tm, x0, y0, oc) in g["members"]:
                    if t < tm:
                        continue
                    u = ease_out((t - tm) / max(0.05, g["release"] - tm))
                    x, y = x0 + (px - x0) * u, y0 + (py - y0) * u
                    w = ease_in(u) ** 1.3
                    sz = int(size0 * (1 + 0.18 * w + 0.04 * math.sin(t * 60) * w))
                    rgb, m = sprite(mixw(PALETTE[oc], w * 0.85), sz)
                    img.paste(rgb, (int(x - sz / 2), int(y - sz / 2)), m)
                    rad = BR * (1.2 + 1.4 * w)
                    g_.ellipse(((x - rad) / 2, (y - rad) / 2, (x + rad) / 2, (y + rad) / 2), fill=mul(mixw(PALETTE[oc], 0.4), 0.7 * w))
                oc = g["members"][0][3]
                for j in range(3):                            # pressure ripples
                    rk = (k * 1.6 - j * 0.35)
                    if 0 < rk < 1:
                        rad = BR * (1.2 + 2.6 * rk)
                        a = (1 - rk) * 0.55
                        g_.ellipse(((px - rad) / 2, (py - rad) / 2, (px + rad) / 2, (py + rad) / 2), outline=mul(mixw(PALETTE[oc], 0.3), a), width=2)
            else:
                if "burst" not in g:
                    continue
                age = t - g["release"]
                bx, by = g["burst"]
                if age < 0.12:                                # white flash
                    rad = BR * (1.4 + 2.5 * age / 0.12)
                    a = 1 - age / 0.12
                    g_.ellipse(((bx - rad) / 2, (by - rad) / 2, (bx + rad) / 2, (by + rad) / 2), fill=mul((255, 255, 240), a))
                    r2 = BR * 1.3 * a
                    d.ellipse((bx - r2, by - r2, bx + r2, by + r2), fill=(255, 255, 245))
                for j in range(2):                            # shock rings
                    ra = age - j * 0.08
                    if 0 < ra < 0.4:
                        rad = BR + 110 * ease_out(ra / 0.4)
                        a = (1 - ra / 0.4) * 0.8
                        oc = PALETTE[g["members"][0][3]]
                        g_.ellipse(((bx - rad) / 2, (by - rad) / 2, (bx + rad) / 2, (by + rad) / 2), outline=mul(oc, a), width=3)
                sh = g["sh"]
                for j in range(len(sh["ang"])):               # shards
                    life = sh["life"][j]
                    if age > life:
                        continue
                    dist = sh["sp"][j] * 0.28 * (1 - math.exp(-age / 0.2))
                    x = bx + dist * math.cos(sh["ang"][j]); y = by + dist * math.sin(sh["ang"][j])
                    a = (1 - age / life) ** 0.7
                    s = sh["size"][j] * (0.6 + 0.4 * a)
                    rot = sh["rot"][j] + sh["spin"][j] * age
                    tri = [(x + s * math.cos(rot + q * 2.1), y + s * math.sin(rot + q * 2.1)) for q in range(3)]
                    col = (255, 255, 235) if sh["white"][j] else mixw(PALETTE[sh["col"][j]], 0.15)
                    d.polygon(tri, fill=mul(col, 0.35 + 0.65 * a))
                    g_.ellipse(((x - s) / 2, (y - s) / 2, (x + s) / 2, (y + s) / 2), fill=mul(col, 0.6 * a))
                if "spawn" in g and age < 1.3 and g.get("emit_left", 0) > 0 or (age < 0.25 and "spawn" in g):
                    _, _, ddx, ddy = self.a.back_point(min(t, EXP))
                    sx, sy = CX + ddx * (GEAR_R + BR * 0.6), CY + ddy * (GEAR_R + BR * 0.6)
                    pulse = 0.55 + 0.45 * math.sin(age * 40)
                    rad = BR * (1.9 + 0.5 * pulse)
                    g_.ellipse(((sx - rad) / 2, (sy - rad) / 2, (sx + rad) / 2, (sy + rad) / 2), fill=mul(PALETTE[g["new"]], 0.55))
        glow = glow.filter(ImageFilter.GaussianBlur(7)).resize((W, H), Image.BILINEAR)
        img = ImageChops.add(img, glow)
        if te >= 0 and te < 0.35:                           # white flash
            img = Image.blend(img, Image.new("RGB", (W, H), (255, 252, 245)), 0.55 * (1 - te / 0.35) ** 1.5)
        shake = (pres ** 2 * 9) if te < 0 else 14 * math.exp(-te / 0.18)
        if shake > 0.5:
            rs = np.random.default_rng(fi)
            img = ImageChops.offset(img, int(rs.uniform(-shake, shake)), int(rs.uniform(-shake, shake)))
        tail = self.total - t
        if tail < 0.4:
            img = Image.blend(Image.new("RGB", (W, H)), img, max(0.0, tail / 0.4))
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


SEMI = [0, 2, 4, 7, 9, 0, 2, 4, 7, 9]           # every colour has its own note (pentatonic: always pleasant)
BASE = {0: 300.0, 1: 560.0, 2: 400.0, 3: 980.0}  # wall: dull rubber thump, arm: rubbery boing, gear, ball-ball: tiny bubble blip


def lowpass(x, fc, order=2):
    """zero-phase FFT low-pass (soft, no ringing): takes the 'edge' off a sound"""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1.0 / (1.0 + (f / fc) ** (2 * order))
    return np.fft.irfft(X, len(x)).astype(np.float32)


def bloop(f0, dur, glide, tau, seed=0, wet=0.0):
    """soft rubbery/bubbly blip: a sine whose pitch glides (glide>0 rises like a bubble, <0 falls like a boing),
    smooth attack, round decay; optional wet squish noise"""
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.arange(n) / SR
    fi = f0 * (1 + glide * np.exp(-t / (tau * 0.7)))
    ph = 2 * np.pi * np.cumsum(fi) / SR
    env = np.exp(-t / tau) * (1 - np.exp(-t / 0.0012))
    x = (np.sin(ph) + 0.25 * np.sin(2 * ph + 0.6) * np.exp(-t / (tau * 0.5))) * env
    if wet > 0:
        nz = rng.standard_normal(n)
        nz = lowpass(nz.astype(np.float32), 1800.0)
        x = x + nz * np.exp(-t / 0.006) * wet * 3.0
    return x.astype(np.float32)


def tick(kind, ci, hard, seed):
    """one soft ASMR impact: rubber / bubble, never a hard click.
    kind 0 wall (round thump), 1 arm (rubbery boing), 2 gear, 3 ball against ball (tiny bubble blip)"""
    rng = np.random.default_rng(seed)
    f = BASE[kind] * 2 ** ((SEMI[ci % 10] + (ci // 5)) / 12.0) * rng.uniform(0.985, 1.015)
    if kind == 0:
        x = bloop(f * 0.8, 0.10, -0.35, 0.032, seed, wet=0.05 + 0.1 * hard)
    elif kind == 1:
        x = bloop(f, 0.11, -0.30, 0.036, seed, wet=0.08 + 0.1 * hard)
    elif kind == 2:
        x = bloop(f * 0.8, 0.14, -0.3, 0.045, seed, wet=0.06)
    else:
        x = bloop(f, 0.07, 0.55, 0.016, seed, wet=0.02 + 0.04 * hard)
    return lowpass(x, 3000.0 if hard < 0.6 else 4200.0)


def squish_pop(dur=0.34, seed=0, n_pops=28):
    """crush: a cluster of soft bubble pops over a low wet 'slurp' - satisfying, never crunchy"""
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    out = np.zeros(n, np.float32)
    for _ in range(n_pops):
        i = int(rng.uniform(0, 0.8) ** 1.5 * n)
        p = bloop(rng.uniform(380, 1500), 0.07, rng.uniform(0.3, 0.9), rng.uniform(0.012, 0.03), int(rng.integers(1e6))) * rng.uniform(0.25, 0.8)
        m = min(len(p), n - i)
        out[i:i + m] += p[:m]
    t = np.arange(n) / SR
    sl = np.sin(2 * np.pi * np.cumsum(190 * np.exp(-t / 0.18) + 60) / SR) * np.exp(-t / 0.12) * (1 - np.exp(-t / 0.01))
    out += sl.astype(np.float32) * 0.6
    return lowpass(out, 4500.0)


def add_impacts(mix, a, rng):
    """one sound for every single impact the simulation logged"""
    bank = {}
    for kind in range(4):
        for ci in range(len(PALETTE)):
            for hq in range(3):
                bank[(kind, ci, hq)] = tick(kind, ci, hq / 2.0, kind * 1000 + ci * 10 + hq)
    gain = {0: 0.15, 1: 0.17, 2: 0.15, 3: 0.09}
    nt = np.array([h[0] for h in a.nh]); nn = np.array([h[1] for h in a.nh])
    for t, kind, sp, x, c in a.hits:
        nnow = nn[min(len(nn) - 1, int(np.searchsorted(nt, t)))]
        # once the circle is crowded the ball-on-ball blips step back so the impacts on the pliers / wall stay audible
        dens = min(1.0, max(0.0, (nnow - 150) / 200.0))
        for j in range(len(sp)):
            v = float(sp[j])
            hq = 0 if v < 90 else (1 if v < 280 else 2)
            g = gain[kind] * (0.22 + 0.78 * min(1.0, v / 320.0) ** 0.7)
            if kind == 3:
                if rng.random() > 1.0 - 0.92 * dens:
                    continue
                g *= 1.0 - 0.6 * dens
                hq = min(hq, 1 if dens < 0.5 else 0)
            else:
                g *= 1.0 + 0.2 * dens
            mix.add(t + 0.0083 * rng.random(), bank[(kind, int(c[j]), hq)], g, float(np.clip((x[j] - CX) / R * 0.8, -1, 1)))


PENT = [0, 2, 4, 7, 9]


def drop(f, tau, hard=0.5):
    """one clean, round, calming tap: a pure low tone with a hint of body, smooth attack, soft decay"""
    n = int(SR * (tau * 6 + 0.02))
    t = np.arange(n) / SR
    fi = f * (1 + 0.035 * np.exp(-t / 0.03))
    ph = 2 * np.pi * np.cumsum(fi) / SR
    x = np.sin(ph) + 0.42 * hard * np.sin(2 * ph) * np.exp(-t / (tau * 0.5)) + 0.05 * np.sin(3 * ph) * np.exp(-t / (tau * 0.25))
    x *= (1 - np.exp(-t / 0.0018)) * np.exp(-t / tau)
    nz = np.random.default_rng(int(f * 10)).standard_normal(n)
    nz = nz - np.convolve(nz, np.ones(5) / 5, mode="same")                 # a hint of air / contact: crisp, not clicky
    x = x + nz * np.exp(-t / 0.0012) * (1 - np.exp(-t / 0.0004)) * 0.10
    return lowpass(x.astype(np.float32), 7500.0)


def add_taps(mix, a, rng):
    """one soft tap for the impacts - but never a wall of them: the loudest few per 60 ms are kept"""
    bank = {}
    base = {0: 310.0, 1: 440.0, 2: 392.0, 3: 660.0}          # wall / arm / gear / ball-on-ball
    tau = {0: 0.055, 1: 0.075, 2: 0.06, 3: 0.04}
    wk = {0: 1.0, 1: 1.25, 2: 1.0, 3: 0.55}
    nt = np.array([h[0] for h in a.nh]); nn = np.array([h[1] for h in a.nh])
    ev = []
    for t, kind, sp, x, c in a.hits:
        nnow = nn[min(len(nn) - 1, int(np.searchsorted(nt, t)))]
        for j in range(len(sp)):
            ev.append((t, kind, float(sp[j]), float(x[j]), int(c[j]), nnow))
    ev.sort()
    win = {}
    for e in ev:
        win.setdefault(int(e[0] / 0.06), []).append(e)
    for w, es in win.items():
        nnow = es[0][5]
        keep = 3 if nnow < 120 else (2 if nnow < 300 else 1)
        es = [e for e in es if e[2] > (35 if nnow < 200 else 70)]
        es.sort(key=lambda e: -e[2] * wk[e[1]])
        for t, kind, v, x, ci, _ in es[:keep]:
            key = (kind, ci % 10)
            if key not in bank:
                bank[key] = drop(base[kind] * 2 ** (PENT[ci % 5] / 12.0), tau[kind], 0.5)
            g = 0.55 * (0.18 + 0.82 * min(1.0, v / 300.0) ** 0.8) * wk[kind] ** 0.5
            mix.add(t + 0.006 * rng.random(), bank[key], g, float(np.clip((x - CX) / R * 0.7, -1, 1)))


def bwomp(dur=0.34, f0=170.0, f1=70.0):
    """a soft, deep, round 'bwomp' - the press closing"""
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.07)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.10) * (1 - np.exp(-t / 0.004))
    return x.astype(np.float32)


def plip(f, dur=0.12):
    """a single gentle bubble: soft rising sine"""
    n = int(SR * dur)
    t = np.arange(n) / SR
    fi = f * (1 + 0.55 * (1 - np.exp(-t / 0.02)))
    x = np.sin(2 * np.pi * np.cumsum(fi) / SR) * np.exp(-t / 0.035) * (1 - np.exp(-t / 0.003))
    return lowpass(x.astype(np.float32), 2400.0)


def build_audio(a, total):
    rng = np.random.default_rng(5)
    mix = audio.Mix(total + 1)
    ev = a.events
    add_taps(mix, a, rng)
    last = -9.0
    for k, g in enumerate(a.groups):
        if "burst" not in g or g["release"] - last < 0.28:        # one calm crush sound at a time
            continue
        last = g["release"]
        m = len(g["members"])
        x = g["burst"][0]
        pan = (x - CX) / R * 0.5
        mix.add(g["release"], bwomp(0.34, 150 + 5 * min(m, 8), 62), 0.50 + 0.03 * min(m, 6), pan)
        mix.add(g["release"] + 0.03, plip(330 + 38 * (k % 5)), 0.17, pan)
        mix.add(g["release"] + 0.11, plip(440 + 38 * (k % 5)), 0.10, pan)
    lastp = -9.0
    for (t, ci, x) in ev["spawn"]:
        if t - lastp < 0.13:
            continue
        lastp = t
        mix.add(t + 0.02, plip(280 + 35 * PENT[ci % 5] / 2, 0.1), 0.09, (x - CX) / R * 0.6)
    # finale: a slow, soft swell of air and a low tone while the circle fills up, then a deep round burst
    te = a.explode_at
    rl = PRESS + 1.0
    n = int(SR * rl)
    sw = lowpass(rng.standard_normal(n).astype(np.float32), 700.0, 2) * 40.0
    swe = (np.arange(n) / n) ** 2
    mix.add(te - rl, (sw * swe).astype(np.float32), 0.10)
    tt = np.arange(n) / SR
    lo = np.sin(2 * np.pi * np.cumsum(60 + 38 * (tt / rl) ** 1.5) / SR) * swe
    mix.add(te - rl, lo.astype(np.float32), 0.14)
    mix.add(te, audio.thud(1.8, 115, 30), 0.95)
    mix.add(te, lowpass(audio.whoosh(1.5, False, seed=9).astype(np.float32), 1600.0), 0.32)
    for j in range(7):
        mix.add(te + 0.06 + 0.09 * j, plip(rng.uniform(300, 700), 0.14), 0.12, rng.uniform(-0.7, 0.7))
    out = mix.buf[: int(SR * total)]
    out = np.tanh(out * 1.15) / np.tanh(1.15)
    out = np.stack([lowpass(out[:, 0].copy(), 9500.0), lowpass(out[:, 1].copy(), 9500.0)], 1)
    fade = int(SR * 0.5)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    out *= 0.34 / max(1e-6, np.abs(out).max())
    return out


SEED = 5
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")
VIDEO_ID = "16_full"


def main():
    if "--seeds" in sys.argv:
        from multiprocessing import Pool
        k = int(sys.argv[sys.argv.index("--seeds") + 1])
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
        times = [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")] if len(sys.argv) > sys.argv.index("--stills") + 1 else [1, 5, 10, 16, 22, 30, 40]
        for j, v in enumerate(times):
            Image.frombytes("RGB", (W, H), r.render(min(n - 1, int(v * FPS)))).save(f"{OUT}/still_{j}.png")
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
