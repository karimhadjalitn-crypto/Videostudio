"""Frame renderer: draws one 1080x1920 frame from a simulation snapshot."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

from sim import (W, H, FPS, PANEL_TOP, FINISH_Y, COL, wall_ys)

FONT_PATH = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
BG = (5, 5, 9)
DIM = (120, 124, 140)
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
        self.rng = np.random.default_rng(99)
        # pre-roll debris for every break so it is deterministic
        self.debris = {}
        for side in self.breaks:
            for t, k, y in self.breaks[side]:
                x0, x1 = COL[side]
                n = 30
                self.debris[(side, k)] = dict(
                    x=self.rng.uniform(x0 + 20, x1 - 20, n),
                    vx=self.rng.uniform(-260, 260, n),
                    vy=self.rng.uniform(-620, -80, n),
                    s=self.rng.uniform(3, 7, n))
        self.base = self._build_base()

    # ------------------------------------------------------------------ base
    def _build_base(self):
        yy = np.linspace(0, 1, H)[:, None]
        xx = np.linspace(-1, 1, W)[None, :]
        vign = 1.0 - 0.55 * np.clip((xx ** 2) * 0.8 + ((yy - 0.45) * 2) ** 2 * 0.25, 0, 1)
        arr = np.zeros((H, W, 3), np.float32)
        arr[:] = np.array(BG, np.float32)
        arr *= vign[..., None]
        img = Image.fromarray(arr.astype(np.uint8))
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        for key, cfg in self.sides.items():
            x0, x1 = COL[key]
            top, bot = PANEL_TOP, FINISH_Y + 30
            d.rounded_rectangle((x0, top, x1, bot), 18, fill=mul(cfg.color, 0.06))
            d.rounded_rectangle((x0, top, x1, bot), 18, outline=cfg.color, width=4)
            g.rounded_rectangle((x0 // 2, top // 2, x1 // 2, bot // 2), 9, outline=cfg.color, width=4)
            # checkered finish strip
            sq = 20
            for i in range((x1 - x0) // sq + 1):
                for j in range(2):
                    if (i + j) % 2 == 0:
                        d.rectangle((x0 + i * sq, FINISH_Y + j * 15, min(x0 + (i + 1) * sq, x1), FINISH_Y + j * 15 + 15),
                                    fill=(235, 235, 240))
        d.text((W // 2, 200), self.m.title, font=F(96), fill=(255, 255, 255), anchor="mm")
        g.text((W // 4, 100), self.m.title, font=F(48), fill=(120, 120, 140), anchor="mm")
        glow = glow.filter(ImageFilter.GaussianBlur(9)).resize((W, H), Image.BILINEAR)
        return ImageChops.add(img, glow)

    # --------------------------------------------------------------- helpers
    def _txt(self, d, xy, s, size, fill, stroke=0, anchor="mm"):
        d.text(xy, s, font=F(size), fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=(0, 0, 0))

    def _chip(self, d, cx, cy, s, size, color):
        f = F(size)
        w = d.textlength(s, font=f) + 36
        h = size * 1.5
        d.rounded_rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), h / 2, fill=mul(color, 0.18), outline=color, width=3)
        d.text((cx, cy), s, font=f, fill=color, anchor="mm")

    def _rule_text(self, cfg):
        parts = []
        if cfg.p_mult > 1:
            parts.append(f"×{cfg.p_mult} POWER PER LEVEL")
        if cfg.n_add:
            parts.append(f"+{cfg.n_add} BALLS PER LEVEL")
        return " & ".join(parts)

    # ----------------------------------------------------------------- frame
    def render(self, fi):
        t_vid = fi / FPS
        ts = t_vid - self.intro                      # sim time of this frame
        snap_i = max(0, min(len(self.frames) - 1, int(round(ts * FPS)))) if ts > 0 else 0
        snap = self.frames[snap_i]
        img = self.base.copy()
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        after_win = ts >= self.win_t
        loser_dim = 1.0
        if after_win:
            loser_dim = 1.0 - 0.62 * ease_out((ts - self.win_t) / 0.5)

        for key, cfg in self.sides.items():
            s = snap[key]
            dim = loser_dim if (after_win and key != self.win_side) else 1.0
            self._draw_side(d, g, key, cfg, s, ts, dim)
            self._draw_header(d, g, key, cfg, s, ts, dim)

        self._draw_overlays(d, g, ts)

        glow = glow.filter(ImageFilter.GaussianBlur(7)).resize((W, H), Image.BILINEAR)
        img = ImageChops.add(img, glow)
        return img.tobytes()

    # ------------------------------------------------------------------ side
    def _draw_side(self, d, g, key, cfg, s, ts, dim):
        x0, x1 = COL[key]
        color = mul(cfg.color, dim)
        L = self.m.levels
        k = s["k"]
        cx = (x0 + x1) / 2

        # walls (lines now, numbers after the balls so the pile never hides them)
        labels = []
        for j in range(k, L):
            y = self.walls[j]
            active = j == k
            hp_full = self.m.hp0 * self.m.hp_mult ** j
            hp = s["hp"] if active else hp_full
            label = fmt(hp)
            if active:
                frac = hp / hp_full
                flash = max(0.0, 1.0 - s["since_hit"] / 0.09) if ts >= 0 else 0
                flash *= 0.75 if s["n"] == 1 else 0.3
                th = 5 + 5 * frac + 5 * flash
                lc = tuple(int(c + (255 - c) * flash * 0.7) for c in color)
                size = 54
                tw = d.textlength(label, font=F(size))
            else:
                th, lc, size = 3, mul(color, 0.45), 25
                tw = d.textlength(label, font=F(size))
            gap = tw / 2 + 14
            for xa, xb in ((x0 + 8, cx - gap), (cx + gap, x1 - 8)):
                d.line((xa, y, xb, y), fill=lc, width=int(th))
                g.line((xa / 2, y / 2, xb / 2, y / 2), fill=mul(lc, 0.8), width=max(1, int(th / 2) + 1))
            labels.append((y, label, size, active))

        # break effects (shockwave line + debris)
        popups = []
        past = [b for b in self.breaks[key] if b[0] <= ts]
        latest = past[-1][1] if past else -1
        for t_b, kb, yb in self.breaks[key]:
            a = ts - t_b
            if 0 <= a < 0.8:
                if a < 0.22:
                    h = int(16 * (1 - a / 0.22)) + 2
                    d.rectangle((x0 + 6, yb - h // 2, x1 - 6, yb + h // 2), fill=mul((255, 255, 255), dim))
                    g.rectangle(((x0 + 6) / 2, (yb - h) / 2, (x1 - 6) / 2, (yb + h) / 2), fill=mul(cfg.color, dim))
                db = self.debris[(key, kb)]
                x = db["x"] + db["vx"] * a
                y = yb + db["vy"] * a + 0.5 * 2600 * a * a
                fade = 1 - a / 0.8
                for xi, yi, si in zip(x, y, db["s"]):
                    d.ellipse((xi - si, yi - si, xi + si, yi + si), fill=mul(cfg.color, fade * dim))
                # popup text
                if kb + 1 < L and kb == latest:
                    txt = self._popup(cfg)
                    if txt:
                        py = yb - 30 - 70 * ease_out(a / 0.8)
                        popups.append((py, txt, fade * dim))

        # balls
        xs, ys = s["x"], s["y"]
        r = s["r"]
        hero = len(xs) == 1
        for xi, yi in zip(xs, ys):
            if hero:
                d.ellipse((xi - r, yi - r, xi + r, yi + r), fill=mul((235, 250, 255), dim))
                g.ellipse(((xi - r * 1.7) / 2, (yi - r * 1.7) / 2, (xi + r * 1.7) / 2, (yi + r * 1.7) / 2), fill=mul(cfg.color, dim))
            else:
                d.ellipse((xi - r, yi - r, xi + r, yi + r), fill=mul(cfg.color, dim * 1.0))
        if not hero and len(xs):
            for xi, yi in zip(xs[::3], ys[::3]):
                g.ellipse((xi / 2 - 3.5, yi / 2 - 3.5, xi / 2 + 3.5, yi / 2 + 3.5), fill=mul(cfg.color, 0.55 * dim))

        for py, txt, fade in popups:
            self._txt(d, (cx, py), txt, 62, mul((255, 255, 255), fade), stroke=5)
        for y, label, size, active in labels:
            self._txt(d, (cx, y), label, size, mul((255, 255, 255), dim) if active else mul(DIM, dim),
                      stroke=5 if active else 0)

    def _popup(self, cfg):
        if cfg.p_mult > 1:
            return f"POWER ×{cfg.p_mult}"
        if cfg.n_add:
            return f"+{cfg.n_add} BALLS"
        return ""

    # ---------------------------------------------------------------- header
    def _draw_header(self, d, g, key, cfg, s, ts, dim):
        x0, x1 = COL[key]
        cx = (x0 + x1) // 2
        color = mul(cfg.color, dim)
        label = "BALL POWER" if cfg.big == "power" else f"BALLS · POWER {cfg.p0} EACH"
        value = s["power"] if cfg.big == "power" else s["n"]
        self._txt(d, (cx, 326), label, 27, mul(DIM, dim))
        pop = 0.0
        for t_b, kb, yb in self.breaks[key]:
            a = ts - t_b
            if a >= 0:
                pop = max(pop, math.exp(-a / 0.13))
        size = 118 * (1 + 0.22 * pop)
        self._txt(d, (cx, 408), fmt(value), size, mul((255, 255, 255), dim))
        g.text((cx / 2, 204), fmt(value), font=F(size / 2), fill=mul(cfg.color, 0.9 * dim), anchor="mm")
        lvl = min(s["k"] + 1, self.m.levels)
        self._txt(d, (cx, 486), f"LEVEL {lvl}/{self.m.levels}", 27, mul(DIM, dim))
        self._chip(d, cx, 538, self._rule_text(cfg), 27, color)

    # -------------------------------------------------------------- overlays
    def _draw_overlays(self, d, g, ts):
        mid_y = 1040
        cxm = W // 2
        if ts < 0:
            t = ts + self.intro
            self._txt(d, (cxm, 275), "PICK A SIDE BEFORE THE RACE STARTS", 33, DIM)
            # dark box + countdown
            d.rounded_rectangle((cxm - 330, mid_y - 230, cxm + 330, mid_y + 190), 36, fill=(6, 6, 12), outline=(70, 72, 90), width=3)
            blink = 0.65 + 0.35 * math.sin(t * 9)
            self._txt(d, (cxm, mid_y - 140), "PICK YOUR SIDE", 66, mul((255, 255, 255), blink))
            n = 3 - int(t / (self.intro / 3)) if t < self.intro else 1
            n = max(1, min(3, n))
            frac = (t % (self.intro / 3)) / (self.intro / 3)
            sz = 230 * (1 + 0.35 * math.exp(-frac / 0.12))
            self._txt(d, (cxm, mid_y + 30), str(n), sz, (255, 255, 255))
            g.text((cxm / 2, (mid_y + 30) / 2), str(n), font=F(sz / 2), fill=(120, 120, 150), anchor="mm")
            return

        self._txt(d, (cxm, 275), f"FIRST TO BREAK ALL {self.m.levels} WALLS WINS", 33, DIM)
        if ts < 0.7:
            a = 1 - ts / 0.7
            self._txt(d, (cxm, mid_y), "GO!", 200 * (1 + 0.3 * (1 - a)), mul((255, 255, 255), a), stroke=6)

        # winner banner
        tb = ts - (self.win_t + 0.4)
        if tb >= 0:
            wcfg = self.sides[self.win_side]
            lkey = "right" if self.win_side == "left" else "left"
            lcfg = self.sides[lkey]
            lsnap = self.frames[min(len(self.frames) - 1, int(round(ts * FPS)))][lkey]
            full = self.m.hp0 * self.m.hp_mult ** (self.m.levels - 1)
            pct = int(round(100 * lsnap["hp"] / full))
            slide = ease_out(tb / 0.35)
            oy = (1 - slide) * 60
            alpha = slide
            x0, x1, y0, y1 = 70, W - 70, 790 + oy, 1250 + oy
            d.rounded_rectangle((x0, y0, x1, y1), 40, fill=(6, 6, 12), outline=mul(wcfg.color, alpha), width=6)
            g.rounded_rectangle((x0 / 2, y0 / 2, x1 / 2, y1 / 2), 20, outline=mul(wcfg.color, alpha), width=5)
            self._txt(d, (cxm, 905 + oy), f"{wcfg.name} WINS", 150, mul(wcfg.color, alpha), stroke=0)
            g.text((cxm / 2, (905 + oy) / 2), f"{wcfg.name} WINS", font=F(75), fill=mul(wcfg.color, 0.8 * alpha), anchor="mm")
            if lsnap["hp"] > 0:
                sub = f"{lcfg.name} was only {pct}% away from the last wall" if pct >= 1 else f"{lcfg.name} missed the last wall by a hair"
            else:
                sub = f"{lcfg.name} was one hit short"
            self._txt(d, (cxm, 1020 + oy), sub, 36, mul((235, 235, 245), alpha))
            wsnap = self.frames[min(len(self.frames) - 1, int(round(ts * FPS)))][self.win_side]
            self._txt(d, (cxm, 1110 + oy), self._winner_fact(wcfg, wsnap, lsnap), 36, mul(DIM, alpha))
            pulse = 0.8 + 0.2 * math.sin(tb * 7)
            self._txt(d, (cxm, 1190 + oy), "DID YOU PICK RIGHT?", 56, mul((255, 255, 255), alpha * pulse))

    def _winner_fact(self, wcfg, wsnap, lsnap):
        if wcfg.n0 == 1 and wcfg.n_add == 0:
            return f"1 ball beat {lsnap['n']:,} balls"
        return f"{wsnap['n']:,} balls beat the single ball"
