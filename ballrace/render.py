"""Frame renderer (clean style): draws one 1080x1920 frame from a simulation snapshot.

Deliberately minimal: a title, one big number + one rule line per side, a thin
stack of walls where only the wall being attacked shows its HP, and the balls.
"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

from sim import (W, H, FPS, PANEL_TOP, FINISH_Y, COL, wall_ys)

FONT_PATH = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
BG = (7, 7, 11)
DIM = (125, 128, 145)
MAX_DRAWN = 2200                      # draw at most this many balls (the pile is solid anyway)
_fonts = {}


def F(size):
    size = int(round(size))
    if size not in _fonts:
        _fonts[size] = ImageFont.truetype(FONT_PATH, size)
    return _fonts[size]


def mul(c, a):
    return tuple(max(0, min(255, int(v * a))) for v in c)


def fmt(n):
    return f"{int(round(n)):,}"


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


class Renderer:
    def __init__(self, match, intro, frames, events):
        self.m, self.intro, self.frames, self.ev = match, intro, frames, events
        self.walls = wall_ys(match.levels)
        self.sides = {"left": match.left, "right": match.right}
        self.win_t, self.win_side = events["win"]
        self.breaks = {"left": [], "right": []}
        for t, side, k, y in events["breaks"]:
            self.breaks[side].append((t, k, y))
        rng = np.random.default_rng(99)
        self.debris = {}
        for side in self.breaks:
            for t, k, y in self.breaks[side]:
                x0, x1 = COL[side]
                n = 18
                self.debris[(side, k)] = dict(
                    x=rng.uniform(x0 + 30, x1 - 30, n), vx=rng.uniform(-220, 220, n),
                    vy=rng.uniform(-520, -80, n), s=rng.uniform(3, 6, n))
        self.base = self._build_base()

    # ------------------------------------------------------------------ base
    def _build_base(self):
        img = Image.new("RGB", (W, H), BG)
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        for key, cfg in self.sides.items():
            x0, x1 = COL[key]
            top, bot = PANEL_TOP, FINISH_Y + 30
            d.rounded_rectangle((x0, top, x1, bot), 18, fill=mul(cfg.color, 0.05))
            d.rounded_rectangle((x0, top, x1, bot), 18, outline=cfg.color, width=4)
            g.rounded_rectangle((x0 // 2, top // 2, x1 // 2, bot // 2), 9, outline=mul(cfg.color, 0.7), width=4)
            sq = 20
            for i in range((x1 - x0) // sq + 1):
                for j in range(2):
                    if (i + j) % 2 == 0:
                        d.rectangle((x0 + i * sq, FINISH_Y + j * 15, min(x0 + (i + 1) * sq, x1), FINISH_Y + j * 15 + 15),
                                    fill=(235, 235, 240))
        d.text((W // 2, 160), self.m.title, font=F(66), fill=(255, 255, 255), anchor="mm")
        glow = glow.filter(ImageFilter.GaussianBlur(8)).resize((W, H), Image.BILINEAR)
        return ImageChops.add(img, glow)

    def _txt(self, d, xy, s, size, fill, stroke=0):
        d.text(xy, s, font=F(size), fill=fill, anchor="mm", stroke_width=stroke, stroke_fill=(0, 0, 0))

    @staticmethod
    def rule_text(cfg):
        parts = []
        if cfg.p_mult > 1:
            parts.append(f"×{cfg.p_mult} POWER PER LEVEL")
        if cfg.n_add:
            parts.append(f"+{cfg.n_add:,} BALLS PER LEVEL")
        return " · ".join(parts)

    # ----------------------------------------------------------------- frame
    def render(self, fi):
        ts = fi / FPS - self.intro
        snap = self.frames[max(0, min(len(self.frames) - 1, int(round(ts * FPS))))]
        img = self.base.copy()
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        after_win = ts >= self.win_t
        for key, cfg in self.sides.items():
            dim = 1.0
            if after_win and key != self.win_side:
                dim = 1.0 - 0.62 * ease_out((ts - self.win_t) / 0.5)
            self._draw_side(d, g, key, cfg, snap[key], ts, dim)
            self._draw_header(d, g, key, cfg, snap[key], ts, dim)
        self._draw_winner(d, g, ts, snap)
        glow = glow.filter(ImageFilter.GaussianBlur(7)).resize((W, H), Image.BILINEAR)
        return ImageChops.add(img, glow).tobytes()

    # ------------------------------------------------------------------ side
    def _draw_side(self, d, g, key, cfg, s, ts, dim):
        x0, x1 = COL[key]
        color = mul(cfg.color, dim)
        L, k = self.m.levels, s["k"]
        cx = (x0 + x1) / 2

        for j in range(k, L):                              # walls: thin lines, only the active one is loud
            y = self.walls[j]
            if j != k:
                d.line((x0 + 8, y, x1 - 8, y), fill=mul(color, 0.32), width=2)
                continue
            hp_full = self.m.hp0 * self.m.hp_mult ** j
            frac = s["hp"] / hp_full
            flash = max(0.0, 1.0 - s["since_hit"] / 0.09) * (0.75 if s["n"] == 1 else 0.3)
            lc = tuple(int(c + (255 - c) * flash) for c in color)
            th = int(5 + 5 * frac + 4 * flash)
            d.line((x0 + 8, y, x1 - 8, y), fill=lc, width=th)
            g.line(((x0 + 8) / 2, y / 2, (x1 - 8) / 2, y / 2), fill=mul(lc, 0.8), width=max(1, th // 2 + 1))

        for t_b, kb, yb in self.breaks[key]:               # break effect: flash line + a few sparks
            a = ts - t_b
            if 0 <= a < 0.7:
                if a < 0.2:
                    h = int(14 * (1 - a / 0.2)) + 2
                    d.rectangle((x0 + 6, yb - h // 2, x1 - 6, yb + h // 2), fill=mul((255, 255, 255), dim))
                    g.rectangle(((x0 + 6) / 2, (yb - h) / 2, (x1 - 6) / 2, (yb + h) / 2), fill=color)
                db = self.debris[(key, kb)]
                fade = 1 - a / 0.7
                xs = db["x"] + db["vx"] * a
                ys = yb + db["vy"] * a + 0.5 * 2600 * a * a
                for xi, yi, si in zip(xs, ys, db["s"]):
                    d.ellipse((xi - si, yi - si, xi + si, yi + si), fill=mul(cfg.color, fade * dim))

        xs, ys, r = s["x"], s["y"], s["r"]
        if len(xs) == 1:                                   # hero ball
            xi, yi = float(xs[0]), float(ys[0])
            d.ellipse((xi - r, yi - r, xi + r, yi + r), fill=mul((240, 250, 255), dim))
            g.ellipse(((xi - r * 1.7) / 2, (yi - r * 1.7) / 2, (xi + r * 1.7) / 2, (yi + r * 1.7) / 2), fill=color)
        else:
            stride = max(1, math.ceil(len(xs) / MAX_DRAWN))
            rr = r + (1.0 if stride > 1 else 0)
            for xi, yi in zip(xs[::stride], ys[::stride]):
                d.ellipse((xi - rr, yi - rr, xi + rr, yi + rr), fill=color)
            for xi, yi in zip(xs[::7 * stride], ys[::7 * stride]):
                g.ellipse((xi / 2 - 3.5, yi / 2 - 3.5, xi / 2 + 3.5, yi / 2 + 3.5), fill=mul(cfg.color, 0.5 * dim))

        if k < L:                                          # HP of the wall under attack, on top of the pile
            self._txt(d, (cx, self.walls[k]), fmt(s["hp"]), 60, mul((255, 255, 255), dim), stroke=6)

    # ---------------------------------------------------------------- header
    def _draw_header(self, d, g, key, cfg, s, ts, dim):
        x0, x1 = COL[key]
        cx = (x0 + x1) // 2
        value = s["power"] if cfg.big == "power" else s["n"]
        pop = max([math.exp(-(ts - t_b) / 0.13) for t_b, _, _ in self.breaks[key] if ts >= t_b] or [0.0])
        base = 150
        while d.textlength(fmt(value), font=F(base)) > 430 and base > 60:   # fit the column
            base -= 6
        size = base * (1 + 0.15 * pop)
        self._txt(d, (cx, 335), fmt(value), size, mul((255, 255, 255), dim))
        g.text((cx / 2, 335 / 2), fmt(value), font=F(size / 2), fill=mul(cfg.color, 0.85 * dim), anchor="mm")
        self._txt(d, (cx, 455), self.rule_text(cfg), 29, mul(cfg.color, dim))

    # ---------------------------------------------------------------- winner
    def _draw_winner(self, d, g, ts, snap):
        tb = ts - (self.win_t + 0.45)
        if tb < 0:
            return
        cfg = self.sides[self.win_side]
        slide = ease_out(tb / 0.35)
        oy = (1 - slide) * 50
        cx = W // 2
        x0, x1, y0, y1 = 120, W - 120, 880 + oy, 1130 + oy
        d.rounded_rectangle((x0, y0, x1, y1), 36, fill=(6, 6, 10), outline=mul(cfg.color, slide), width=6)
        g.rounded_rectangle((x0 / 2, y0 / 2, x1 / 2, y1 / 2), 18, outline=mul(cfg.color, slide), width=5)
        self._txt(d, (cx, 960 + oy), f"{cfg.name} WINS", 140, mul(cfg.color, slide))
        pulse = 0.78 + 0.22 * math.sin(tb * 7)
        self._txt(d, (cx, 1060 + oy), "DID YOU PICK RIGHT?", 50, mul((255, 255, 255), slide * pulse))
