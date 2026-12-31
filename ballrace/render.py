"""Frame renderer: draws one 1080x1920 frame from a simulation snapshot.

Built to the rules in PLAYBOOK.md: coloured question as title, one big number and
one rule line per side, a tug-of-war lead bar, only the attacked wall shows its HP,
screen shake on impacts, short winner banner.
"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

from sim import FPS, W, H, PANEL_TOP, FINISH_Y, COL, wall_ys

FONT_PATH = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
BG = (10, 6, 18)
WHITE = (255, 255, 255)
MAX_DRAWN = 2200                    # draw at most this many swarm balls (the pile is solid anyway)
DY = 50                             # whole layout shifted down by this much
BAR_Y = 548 + DY                    # lead bar (no flags)
BAR_Y_FLAGS = 598 + DY             # lead bar when flags are shown
DIMTXT = (140, 140, 158)
# TikTok covers the top ~230 px (search bar) and the bottom ~420 px (caption, buttons).
# Sim geometry is squashed vertically into the safe band; physics stays in sim units.
SAFE_TOP, SAFE_BOT = 640 + DY, 1395
K = (SAFE_BOT - SAFE_TOP) / (FINISH_Y + 30 - PANEL_TOP)


def Y(y):
    return SAFE_TOP + (np.asarray(y, dtype=float) - PANEL_TOP) * K
_fonts = {}


def F(size):
    size = int(round(size))
    if size not in _fonts:
        _fonts[size] = ImageFont.truetype(FONT_PATH, size)
    return _fonts[size]


def mul(c, a):
    return tuple(max(0, min(255, int(v * a))) for v in c)


def mix(c1, c2, a):
    return tuple(int(x + (y - x) * a) for x, y in zip(c1, c2))


LANG = "en"                         # set from make.py ("en" | "de")
STR = {
    "en": dict(power="POWER", balls="BALLS", per="PER LEVEL", wins="WINS", pick="DID YOU PICK RIGHT?",
               pick2="COMMENT 'RIGHT' OR 'WRONG'", bonus="BONUS BALLS", bonus_pop="BONUS BALLS"),
    "de": dict(power="KRAFT", balls="KUGELN", per="PRO LEVEL", wins="GEWINNT", pick="HAST DU RICHTIG GETIPPT?",
               pick2="SCHREIB 'RICHTIG' ODER 'FALSCH' IN DIE KOMMENTARE", bonus="BONUS-KUGELN",
               bonus_pop="BONUS-KUGELN"),
}


def fmt(n):
    txt = f"{int(round(n)):,}"
    return txt.replace(",", ".") if LANG == "de" else txt


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def progress(match, s):
    """How far a side is: walls broken + fraction of the current wall."""
    k = s["k"]
    if k >= match.levels:
        return float(match.levels)
    full = match.hp0 * match.hp_mult ** k
    return k + (1 - s["hp"] / full)


def lead_track(match, frames, times, win=None, settle=1.0, margin=0.04):
    """Per-frame lead bar position (0..1, 0.5 = level) and the sim times of lead changes.
    The bar shows the lead in walls (tanh-squashed); after the win it fills with the winner."""
    split, changes, leader = [], [], 0
    sm = 0.5
    for fr, t in zip(frames, times):
        pl, pr = progress(match, fr["left"]), progress(match, fr["right"])
        tgt = 0.5 + 0.45 * math.tanh((pl - pr) / 1.2)
        if win is not None and t >= win[0]:
            tgt = 1.0 if win[1] == "left" else 0.0
        sm += (tgt - sm) * 0.35
        split.append(sm)
        d = pl - pr
        new = leader
        if d > margin:
            new = -1                     # left leads
        elif d < -margin:
            new = 1                      # right leads
        if new != leader:
            if leader != 0 and t > settle and (win is None or t < win[0]):
                changes.append((t, "left" if new == -1 else "right"))
            leader = new
    return split, changes


class Renderer:
    def __init__(self, match, times, frames, events, title_parts):
        self.m, self.times, self.frames, self.ev = match, times, frames, events
        self.title_parts = title_parts
        self.walls = [float(Y(w)) for w in wall_ys(match.levels)]
        self.sides = {"left": match.left, "right": match.right}
        self.events = events
        self.win_t, self.win_side = events["win"]
        self.flags = {}
        for key, cfg in self.sides.items():
            if cfg.flag:
                fl = Image.open(cfg.flag).convert("RGBA").resize((132, 99), Image.LANCZOS)
                m = Image.new("L", fl.size, 0)
                ImageDraw.Draw(m).rounded_rectangle((0, 0, fl.size[0] - 1, fl.size[1] - 1), 14, fill=255)
                fl.putalpha(m)
                self.flags[key] = fl
        self.bar_y = BAR_Y_FLAGS if self.flags else BAR_Y
        self.breaks = {"left": [], "right": []}
        for t, side, k, y in events["breaks"]:
            self.breaks[side].append((t, k, float(Y(y))))
        self.split, self.changes = lead_track(match, frames, times, events["win"])
        rng = np.random.default_rng(99)
        self.debris = {}
        for side in self.breaks:
            for t, k, y in self.breaks[side]:
                x0, x1 = COL[side]
                n = 20
                self.debris[(side, k)] = dict(
                    x=rng.uniform(x0 + 30, x1 - 30, n), vx=rng.uniform(-240, 240, n),
                    vy=rng.uniform(-560, -90, n), s=rng.uniform(3, 6.5, n))
        self.base = self._build_base()

    # ------------------------------------------------------------------ base
    def _build_base(self):
        yy = np.linspace(-1, 1, H)[:, None]
        xx = np.linspace(-1, 1, W)[None, :]
        vign = 1.0 - 0.5 * np.clip(xx ** 2 * 0.6 + yy ** 2 * 0.5, 0, 1)
        arr = np.ones((H, W, 3), np.float32) * np.array(BG, np.float32) * vign[..., None]
        img = Image.fromarray(arr.astype(np.uint8))
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        for key, cfg in self.sides.items():
            x0, x1 = COL[key]
            top, bot = SAFE_TOP, SAFE_BOT + 8
            d.rounded_rectangle((x0, top, x1, bot), 18, fill=mul(cfg.color, 0.06))
            d.rounded_rectangle((x0, top, x1, bot), 18, outline=cfg.color, width=4)
            g.rounded_rectangle((x0 // 2, top // 2, x1 // 2, bot // 2), 9, outline=mul(cfg.color, 0.8), width=4)
            sq = 20
            for i in range((x1 - x0) // sq + 1):
                for j in range(2):
                    if (i + j) % 2 == 0:
                        d.rectangle((x0 + i * sq, SAFE_BOT + j * 8, min(x0 + (i + 1) * sq, x1), SAFE_BOT + j * 8 + 8),
                                    fill=(240, 240, 245))
        # coloured title: "1 BALL vs 10,000 BALLS"
        size = 70
        parts = [(txt, self.sides[c].color if c in self.sides else (DIMTXT if c == "dim" else WHITE), c in self.sides)
                 for txt, c in self.title_parts]
        while sum(d.textlength(t, font=F(size)) for t, _, _ in parts) > W - 70:
            size -= 2
        x = (W - sum(d.textlength(t, font=F(size)) for t, _, _ in parts)) / 2
        for txt, col, glows in parts:
            d.text((x, 262 + DY), txt, font=F(size), fill=col, anchor="lm")
            if glows:
                g.text((x / 2, (262 + DY) / 2), txt, font=F(size / 2), fill=mul(col, 0.9), anchor="lm")
            x += d.textlength(txt, font=F(size))
        glow = glow.filter(ImageFilter.GaussianBlur(8)).resize((W, H), Image.BILINEAR)
        return ImageChops.add(img, glow)

    def _txt(self, d, xy, s, size, fill, stroke=0):
        d.text(xy, s, font=F(size), fill=fill, anchor="mm", stroke_width=stroke, stroke_fill=(0, 0, 0))

    @staticmethod
    def rule_text(cfg):
        t = STR[LANG]
        parts = []
        if cfg.p_mult > 1:
            parts.append(f"×{cfg.p_mult} {t['power']}")
        grow = []
        if cfg.n_mult > 1:
            grow.append(f"×{cfg.n_mult:g}")
        if cfg.n_add:
            grow.append(f"+{fmt(cfg.n_add)}")
        if grow:
            parts.append(" ".join(grow) + f" {t['balls']}")
        if cfg.bursts and not grow:
            return t["bonus"]
        return " · ".join(parts) + f" {t['per']}"

    # ----------------------------------------------------------------- frame
    ctas = ()                           # (t0, t1, text) in video seconds; set by make.py

    def render(self, fi):
        ts = self.times[fi]
        snap = self.frames[fi]
        img = self.base.copy()
        self._img = img
        d = ImageDraw.Draw(img)
        glow = Image.new("RGB", (W // 2, H // 2))
        g = ImageDraw.Draw(glow)
        after_win = ts >= self.win_t
        for key, cfg in self.sides.items():
            dim = 1.0
            if after_win and key != self.win_side:
                dim = 1.0 - 0.6 * ease_out((ts - self.win_t) / 0.5)
            self._draw_side(d, g, key, cfg, snap[key], ts, dim)
            self._draw_header(d, g, key, cfg, snap[key], ts, dim)
        self._draw_bar(d, g, fi, ts)
        self._draw_bursts(d, g, ts)
        self._draw_cta(d, g, fi / FPS)
        self._draw_winner(d, g, ts)
        glow = glow.filter(ImageFilter.GaussianBlur(7)).resize((W, H), Image.BILINEAR)
        img = ImageChops.add(img, glow)
        amp = self._shake(ts)
        if amp > 0.6:
            dx = int(round(amp * math.sin(fi * 2.7)))
            dy = int(round(amp * math.cos(fi * 3.9)))
            img = ImageChops.offset(img, dx, dy)
        return img.tobytes()

    def _shake(self, ts):
        amp = 0.0
        for key, cfg in self.sides.items():
            strong = cfg.n_add == 0
            for t_b, kb, _ in self.breaks[key]:
                a = ts - t_b
                if 0 <= a < 0.4:
                    amp = max(amp, (8 if strong else 3) * math.exp(-a / 0.09))
        a = ts - self.win_t
        if 0 <= a < 1.0:
            amp = max(amp, 24 * math.exp(-a / 0.16))
        return amp

    # ------------------------------------------------------------- lead bar
    def _draw_bar(self, d, g, fi, ts):
        x0, x1, h = 60, W - 60, 18
        BAR_Y = self.bar_y
        split = self.split[fi]
        xs = x0 + (x1 - x0) * split
        lc, rc = self.sides["left"].color, self.sides["right"].color
        flash = 0.0
        for t_c, _ in self.changes:
            a = ts - t_c
            if 0 <= a < 0.6:
                flash = max(flash, 1 - a / 0.6)
        d.rounded_rectangle((x0, BAR_Y - h / 2, xs, BAR_Y + h / 2), h / 2, fill=mix(lc, WHITE, flash * 0.6))
        d.rounded_rectangle((xs, BAR_Y - h / 2, x1, BAR_Y + h / 2), h / 2, fill=mix(rc, WHITE, flash * 0.6))
        g.rectangle((x0 / 2, (BAR_Y - h) / 2, xs / 2, (BAR_Y + h) / 2), fill=mul(lc, 0.7))
        g.rectangle((xs / 2, (BAR_Y - h) / 2, x1 / 2, (BAR_Y + h) / 2), fill=mul(rc, 0.7))
        r = 17 + 8 * flash
        d.ellipse((xs - r, BAR_Y - r, xs + r, BAR_Y + r), fill=WHITE)
        g.ellipse((xs / 2 - r, BAR_Y / 2 - r, xs / 2 + r, BAR_Y / 2 + r), fill=(200, 200, 220))

    # ------------------------------------------------------------------ side
    def _draw_side(self, d, g, key, cfg, s, ts, dim):
        x0, x1 = COL[key]
        color = mul(cfg.color, dim)
        L, k = self.m.levels, s["k"]
        cx = (x0 + x1) / 2

        for j in range(k, L):                              # walls: thin lines, only the active one is loud
            y = self.walls[j]
            if j != k:
                d.line((x0 + 8, y, x1 - 8, y), fill=mul(color, 0.35), width=2)
                continue
            hp_full = self.m.hp0 * self.m.hp_mult ** j
            frac = s["hp"] / hp_full
            flash = max(0.0, 1.0 - s["since_hit"] / 0.09) * (0.8 if s["n"] == 1 else 0.3)
            lc = mix(color, WHITE, flash)
            th = int(5 + 5 * frac + 4 * flash)
            d.line((x0 + 8, y, x1 - 8, y), fill=lc, width=th)
            g.line(((x0 + 8) / 2, y / 2, (x1 - 8) / 2, y / 2), fill=mul(lc, 0.85), width=max(1, th // 2 + 1))

        for t_b, kb, yb in self.breaks[key]:               # break: flash line + sparks
            a = ts - t_b
            if 0 <= a < 0.7:
                if a < 0.2:
                    h = int(16 * (1 - a / 0.2)) + 2
                    d.rectangle((x0 + 6, yb - h // 2, x1 - 6, yb + h // 2), fill=mul(WHITE, dim))
                    g.rectangle(((x0 + 6) / 2, (yb - h) / 2, (x1 - 6) / 2, (yb + h) / 2), fill=color)
                db = self.debris[(key, kb)]
                fade = 1 - a / 0.7
                xs = db["x"] + db["vx"] * a
                ys = yb + db["vy"] * K * a + 0.5 * 2600 * K * a * a
                for xi, yi, si in zip(xs, ys, db["s"]):
                    d.ellipse((xi - si, yi - si, xi + si, yi + si), fill=mul(cfg.color, fade * dim))
                    g.ellipse((xi / 2 - si, yi / 2 - si, xi / 2 + si, yi / 2 + si), fill=mul(cfg.color, fade * dim * 0.8))

        xs, ys, r = s["x"], Y(s["y"]), s["r"]
        if len(xs) == 1:                                   # hero ball: white-hot core, coloured halo
            xi, yi = float(xs[0]), float(ys[0])
            g.ellipse(((xi - r * 2.0) / 2, (yi - r * 2.0) / 2, (xi + r * 2.0) / 2, (yi + r * 2.0) / 2), fill=color)
            d.ellipse((xi - r, yi - r, xi + r, yi + r), fill=mix(color, WHITE, 0.75))
        else:
            stride = max(1, math.ceil(len(xs) / MAX_DRAWN))
            rr = r + (1.0 if stride > 1 else 0)
            for xi, yi in zip(xs[::stride], ys[::stride]):
                d.ellipse((xi - rr, yi - rr, xi + rr, yi + rr), fill=color)
            for xi, yi in zip(xs[::7 * stride], ys[::7 * stride]):
                g.ellipse((xi / 2 - 3.5, yi / 2 - 3.5, xi / 2 + 3.5, yi / 2 + 3.5), fill=mul(cfg.color, 0.55 * dim))

        if k < L:                                          # HP of the wall under attack, above the pile
            self._txt(d, (cx, self.walls[k]), fmt(s["hp"]), 62, mul(WHITE, dim), stroke=7)

    # ---------------------------------------------------------------- header
    def _draw_header(self, d, g, key, cfg, s, ts, dim):
        x0, x1 = COL[key]
        cx = (x0 + x1) // 2
        value = s["power"] if cfg.big == "power" else s["n"]
        pop = max([math.exp(-(ts - t_b) / 0.13) for t_b, _, _ in self.breaks[key] if ts >= t_b] or [0.0])
        fl = self.flags.get(key)
        ny, ry, base = (460 + DY, 540 + DY, 118) if fl else (380 + DY, 480 + DY, 150)
        if fl:                                             # flag above the number, dims with a losing side
            rgb = Image.blend(Image.new("RGB", fl.size, (0, 0, 0)), fl.convert("RGB"), dim)
            self._img.paste(rgb, (int(cx - fl.size[0] / 2), 312 + DY), fl.getchannel("A"))
        while d.textlength(fmt(value), font=F(base)) > 330 and base > 60:
            base -= 6
        size = base * (1 + 0.15 * pop)
        self._txt(d, (cx, ny), fmt(value), size, mul(WHITE, dim))
        g.text((cx / 2, ny / 2), fmt(value), font=F(size / 2), fill=mul(cfg.color, 0.9 * dim), anchor="mm")
        rs = 34
        while d.textlength(self.rule_text(cfg), font=F(rs)) > 340 and rs > 18:
            rs -= 1
        self._txt(d, (cx, ry), self.rule_text(cfg), rs, mul(cfg.color, dim))

    def _draw_bursts(self, d, g, ts):
        for t_b, key, k, cnt in self.events.get("bursts", []):
            if not (0 <= ts - t_b < 1.3):
                continue
            tb = ts - t_b
            a = min(1.0, tb / 0.1) * min(1.0, (1.3 - tb) / 0.4)
            x0, x1 = COL[key]
            cx = (x0 + x1) // 2
            txt = f"+{fmt(cnt)}"
            size = 80
            while d.textlength(txt, font=F(size)) > (x1 - x0) and size > 20:
                size -= 2
            y = SAFE_TOP + 90 - 30 * ease_out(min(1.0, tb / 0.5))
            self._txt(d, (cx, y), txt, size, mul(self.sides[key].color, a), stroke=5)
            g.text((cx / 2, y / 2), txt, font=F(size / 2), fill=mul(self.sides[key].color, a * 0.8), anchor="mm")

    def _draw_cta(self, d, g, tv):
        for t0, t1, text in self.ctas:
            if not (t0 <= tv < t1):
                continue
            a = min(1.0, (tv - t0) / 0.3, (t1 - tv) / 0.3)
            pulse = 0.85 + 0.15 * math.sin((tv - t0) * 6)
            size = 38
            while d.textlength(text, font=F(size)) > W - 90 and size > 20:
                size -= 1
            y = self.bar_y + 56
            self._txt(d, (W // 2, y), text, size, mul(WHITE, a * pulse), stroke=5)
            g.text((W // 4, y / 2), text, font=F(size / 2), fill=mul((120, 120, 150), a * 0.6), anchor="mm")

    # ---------------------------------------------------------------- winner
    def _draw_winner(self, d, g, ts):
        tb = ts - (self.win_t + 0.45)
        if tb < 0:
            return
        cfg = self.sides[self.win_side]
        slide = ease_out(tb / 0.3)
        sc = 0.7 + 0.3 * slide + 0.08 * math.exp(-tb / 0.12) * slide
        cx, cy = W // 2, 1040
        bw, bh = 880 * sc, 350 * sc
        d.rounded_rectangle((cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2), 36, fill=(8, 5, 14),
                            outline=mul(cfg.color, slide), width=7)
        g.rounded_rectangle(((cx - bw / 2) / 2, (cy - bh / 2) / 2, (cx + bw / 2) / 2, (cy + bh / 2) / 2), 18,
                            outline=mul(cfg.color, slide), width=6)
        t = STR[LANG]
        head = f"{cfg.name} {t['wins']}"
        wsize = 130
        while d.textlength(head, font=F(wsize)) > 800 and wsize > 50:   # fit inside the banner
            wsize -= 4
        self._txt(d, (cx, cy - 95 * sc), head, wsize * sc, mul(cfg.color, slide))
        g.text((cx / 2, (cy - 95 * sc) / 2), head, font=F(wsize * sc / 2), fill=mul(cfg.color, 0.8 * slide), anchor="mm")
        pulse = 0.78 + 0.22 * math.sin(tb * 7)
        psize = 52
        while d.textlength(t["pick"], font=F(psize)) > 800 and psize > 24:
            psize -= 2
        self._txt(d, (cx, cy + 5 * sc), t["pick"], psize * sc, mul(WHITE, slide * pulse))
        qsize = 34
        while d.textlength(t["pick2"], font=F(qsize)) > 800 and qsize > 18:
            qsize -= 1
        self._txt(d, (cx, cy + 90 * sc), t["pick2"], qsize * sc, mul((200, 200, 215), slide))
