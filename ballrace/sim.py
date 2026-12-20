"""Physics/race simulation for the "Which ball wins?" videos.

Both sides fall through the same stack of walls. Every time a ball lands on
the current wall it bounces and takes `power` HP off it. When the wall is at
0 HP it breaks and the balls fall to the next one. Left/right differ only in
their rules (how many balls, how strong, what grows per level).

The simulation is deterministic (seeded) and produces:
  * one snapshot per video frame (ball positions, HP, level, ...)
  * event lists (hits, wall breaks, win) that drive the sound design
"""
from dataclasses import dataclass, field
import numpy as np

W, H = 1080, 1920
FPS = 30
SUB = 8                      # physics substeps per video frame
DT = 1.0 / (FPS * SUB)
HIT_RATE = 2.4               # bounces per second per ball
AMP = 66.0                   # bounce height in px (must stay below the wall spacing)
G = 8 * AMP * HIT_RATE ** 2  # px/s^2 that gives exactly that height at that rate
VB = G / (2 * HIT_RATE)      # bounce velocity

PANEL_TOP = 600
FINISH_Y = 1640
COL = {"left": (70, 430), "right": (490, 850)}    # panel x-ranges (kept clear of TikTok UI)
PAD = 34


def wall_ys(levels):
    step = (FINISH_Y - PANEL_TOP) / (levels + 1)
    return [PANEL_TOP + step * (k + 1) for k in range(levels)]


@dataclass
class SideCfg:
    name: str
    color: tuple
    n0: int = 1             # starting balls
    n_add: int = 0          # balls added per level
    n_mult: float = 1.0     # balls multiplied per level (applied before n_add)
    bursts: tuple = ()      # bonus levels: ((wall_index, extra_balls), ...) added when that wall breaks
    p0: int = 1             # starting power per ball
    p_mult: int = 1         # power multiplier per level
    drift: float = 12.0     # sideways wobble in px
    big: str = "power"      # which number the header shows ("power"|"count")
    flag: str = ""          # optional flag image shown above the column


@dataclass
class Match:
    left: SideCfg
    right: SideCfg
    levels: int = 12
    hp0: int = 6
    hp_mult: int = 3
    title: str = "WHICH BALL WINS?"
    seed: int = 7


class Side:
    def __init__(self, cfg: SideCfg, key: str, match: Match, rng):
        self.cfg, self.key, self.m, self.rng = cfg, key, match, rng
        self.x0, self.x1 = COL[key]
        self.walls = wall_ys(match.levels)
        self.hp_list = [match.hp0 * match.hp_mult ** k for k in range(match.levels)]
        self.k = 0
        self.hp = float(self.hp_list[0])
        self.power = cfg.p0
        self.n = cfg.n0
        self.won_t = None
        self.last_hit = -9.0
        self.spawn(cfg.n0, PANEL_TOP + 10, 0.0)

    # --- balls -----------------------------------------------------------
    def spawn(self, n, y, spread):
        r, c = self.rng, self.cfg
        x = r.uniform(self.x0 + PAD, self.x1 - PAD, n)
        if c.drift > 50:                       # a single hero ball starts centred
            x[:] = (self.x0 + self.x1) / 2
        ph = r.uniform(0, 2 * np.pi, n)
        yy = y - r.uniform(0, spread, n)
        vy = r.uniform(-150, 150, n) if spread else np.zeros(n)
        if getattr(self, "bx", None) is None:
            self.bx, self.ph, self.y, self.vy = x, ph, yy, vy
        else:
            self.bx = np.concatenate([self.bx, x])
            self.ph = np.concatenate([self.ph, ph])
            self.y = np.concatenate([self.y, yy])
            self.vy = np.concatenate([self.vy, vy])

    @property
    def radius(self):
        if self.cfg.n0 == 1 and self.cfg.n_add == 0:
            return 12 + 1.3 * self.k             # hero ball grows with its power
        return 4.0

    def floor(self):
        if self.k >= self.m.levels:
            return FINISH_Y - self.radius
        return self.walls[self.k] - self.radius

    # --- one physics step -----------------------------------------------
    def step(self, t, frozen, events):
        self.vy += G * DT
        self.y += self.vy * DT
        fl = self.floor()
        hit = (self.y >= fl) & (self.vy > 0)
        nh = int(hit.sum())
        if not nh:
            return
        vin = self.vy[hit].copy()
        self.y[hit] = fl
        jit = 0.04 if self.n == 1 else 0.2
        self.vy[hit] = -VB * self.rng.uniform(1 - jit * 1.2, 1 + jit, nh)
        if frozen or self.k >= self.m.levels:
            return
        events["hits"].append((t, self.key, nh, self.k))
        self.last_hit = t
        self.hp -= nh * self.power
        if self.hp <= 0:
            self.vy[hit] = np.abs(vin)           # smash through the broken wall
            self.break_wall(t, events)

    def break_wall(self, t, events):
        k = self.k
        events["breaks"].append((t, self.key, k, self.walls[k]))
        self.k += 1
        if self.k >= self.m.levels:
            self.hp = 0.0
            self.won_t = t
            return
        self.hp = float(self.hp_list[self.k])
        self.power *= self.cfg.p_mult
        add = int(round(self.n * (self.cfg.n_mult - 1))) + self.cfg.n_add
        bonus = dict(self.cfg.bursts).get(k, 0)
        if bonus:
            events["bursts"].append((t, self.key, k, bonus))
            add += bonus
        if add > 0:
            self.spawn(add, self.walls[k] - 6, 30.0)
            self.n += add

    def snap(self, t):
        drift = self.cfg.drift
        x = self.bx + drift * np.sin(2 * np.pi * 0.42 * t + self.ph)
        x = np.clip(x, self.x0 + 18, self.x1 - 18)
        return dict(x=x.astype(np.float32), y=self.y.astype(np.float32),
                    k=self.k, hp=max(self.hp, 0.0), power=self.power, n=self.n,
                    r=self.radius, since_hit=t - self.last_hit)


def run(match: Match, tail=2.2, win_pause=0.45, record_times=None, record=True):
    """Run the race.

    record_times: sorted sim times at which to take a snapshot (one per video frame).
                  Default = one per 1/FPS. Lets the caller do slow motion.
    record=False: only compute events (fast first pass to find the winning moment).
    """
    rng = np.random.default_rng(match.seed)
    sides = [Side(match.left, "left", match, rng), Side(match.right, "right", match, rng)]
    events = {"hits": [], "breaks": [], "bursts": [], "win": None}
    frames, t, ri = [], 0.0, 0
    end_t = None
    while True:
        frozen = events["win"] is not None
        for s in sides:
            s.step(t, frozen, events)
        if events["win"] is None:
            for s in sides:
                if s.won_t is not None:
                    events["win"] = (s.won_t, s.key)
                    end_t = s.won_t + win_pause + tail
                    break
        t += DT
        if record:
            while True:
                if record_times is not None:
                    if ri >= len(record_times):
                        break
                    nxt = record_times[ri]
                else:
                    nxt = ri / FPS
                if t < nxt:
                    break
                frames.append({s.key: s.snap(t) for s in sides})
                ri += 1
        done = end_t is not None and t > end_t
        if record_times is not None:
            done = ri >= len(record_times)
        if done:
            break
        if t > 120:
            raise RuntimeError("race never finished - retune the match")
    return frames, events


if __name__ == "__main__":
    import sys
    m = Match(
        left=SideCfg("BLUE", (40, 190, 255), 1, 0, 1, 3, drift=140, big="power"),
        right=SideCfg("ORANGE", (255, 125, 25), 1, int(sys.argv[1]) if len(sys.argv) > 1 else 150, 1, 1, drift=14, big="count"),
    )
    fr, ev = run(m)
    w = ev["win"]
    print("winner", w)
    for b in ev["breaks"]:
        print(f"  t={b[0]:6.2f}s  {b[1]:5s} broke wall {b[2]+1}")
    last = fr[-1]
    for k in ("left", "right"):
        s = last[k]
        print(k, "level", s["k"] + 1, "hp left", int(s["hp"]), "balls", s["n"])
    print("frames", len(fr), "duration", len(fr) / FPS)
