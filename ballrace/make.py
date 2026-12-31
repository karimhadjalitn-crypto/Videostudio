"""Build one "Which ball wins?" video, following PLAYBOOK.md.

    python3 make.py            # full render -> output/<id>.mp4
    python3 make.py --stills   # a few preview frames -> output/still_*.png
"""
import os, subprocess, sys, time
import numpy as np
from PIL import Image
import sim, audio, render
from sim import Match, SideCfg, FPS, W, H
from render import Renderer

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")

FLAGS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "flags")

# Each video = a matchup, a title and an id.  Run:  python3 make.py [video_key] [--stills]
VIDEOS = {
    "pink_green": dict(
        id="02_pink_vs_green_v4",
        match=Match(
            left=SideCfg("PINK", (255, 46, 150), n0=1, n_add=0, p0=1, p_mult=3, drift=140, big="power"),
            right=SideCfg("GREEN", (160, 255, 30), n0=1, n_add=2700, p0=1, p_mult=1, drift=14, big="count"),
            levels=12, hp0=6, hp_mult=3, seed=7),
        title=[("1 BALL", "left"), ("  vs  ", "white"), ("29,701 BALLS", "right")],
        hero="left"),
    # Both flags are red, so the sides need different colours: Turkey = white (crescent and star),
    # Albania = red.  Albania is the single ball; the result is pure maths, not a statement.
    "tr_al": dict(
        id="03_turkiye_vs_albania",
        match=Match(
            left=SideCfg("TÜRKİYE", (255, 255, 255), n0=100, n_add=2470, p0=1, p_mult=1, drift=14, big="count",
                         flag=f"{FLAGS}/tr.png"),
            right=SideCfg("ALBANIA", (235, 28, 36), n0=1, n_add=0, p0=1, p_mult=3, drift=140, big="power",
                          flag=f"{FLAGS}/al.png"),
            levels=12, hp0=6, hp_mult=3, seed=7),
        title=[("TÜRKİYE", "left"), ("  vs  ", "dim"), ("ALBANIA", "right")],
        hero="right"),
    # German video: yellow vs violet, bonus-ball bursts give a lead change early (~5 s) and a close finish.
    "de_gelb_violett": dict(
        id="04_gelb_vs_violett_de",
        match=Match(
            left=SideCfg("VIOLETT", (170, 90, 255), n0=1, n_add=0, p0=1, p_mult=3, drift=140, big="power"),
            right=SideCfg("GELB", (255, 214, 0), n0=3, n_add=0, p0=1, p_mult=1, drift=14, big="count",
                          bursts=((2, 12000), (7, 32000))),
            levels=12, hp0=6, hp_mult=3, seed=7),
        title=[("1 KUGEL", "left"), ("  vs  ", "white"), ("44.003 KUGELN", "right")],
        hero="left", lang="de",
        ctas=[(0.4, 5.5, "WER GEWINNT? TIPPE IN DEN KOMMENTAREN"),
              (6.5, 11.5, "VIOLETT ODER GELB? SCHREIB ES UNTEN")]),
}
KEY = next((a for a in sys.argv[1:] if not a.startswith("--")), "pink_green")
V = VIDEOS[KEY]
render.LANG = V.get("lang", "en")
MATCH, TITLE, VIDEO_ID, HERO = V["match"], V["title"], V["id"], V["hero"]

SLOW_LEN = 1.0      # sim seconds before the win that play in slow motion
SLOW_RATE = 0.3     # playback speed during slow motion
RAMP = 0.25         # sim seconds to ease in/out of slow motion


def time_warp(start_t, win_t, end_t):
    """Map sim time <-> video time: the video starts at start_t (skips the slow opening)
    and has a slow-motion window right before the win."""
    s = np.arange(start_t, end_t + 0.5, 1 / 4800)
    a, b = win_t - SLOW_LEN, win_t + 0.04
    rate = np.ones_like(s)
    rate = np.where((s > a - RAMP) & (s <= a), 1 + (SLOW_RATE - 1) * (s - (a - RAMP)) / RAMP, rate)
    rate = np.where((s > a) & (s <= b), SLOW_RATE, rate)
    rate = np.where((s > b) & (s <= b + RAMP), SLOW_RATE + (1 - SLOW_RATE) * (s - b) / RAMP, rate)
    v = np.concatenate([[0.0], np.cumsum(np.diff(s) / rate[1:])])
    return s, v, (float(np.interp(a, s, v)), float(np.interp(b, s, v)))


def main():
    os.makedirs(OUT, exist_ok=True)
    _, ev0 = sim.run(MATCH, record=False)                 # pass 1: when does the race end?
    win_t = ev0["win"][0]
    end_t = win_t + 0.45 + 2.2
    start_t = max(0.0, min(b[0] for b in ev0["breaks"]) - 0.7)   # 1st explosion ~0.7 s into the video
    s_grid, v_grid, slow = time_warp(start_t, win_t, end_t)
    total = float(np.interp(end_t, s_grid, v_grid))
    n_frames = int(total * FPS)
    times = np.interp(np.arange(n_frames) / FPS, v_grid, s_grid)
    frames, events = sim.run(MATCH, record_times=times)    # pass 2: one snapshot per video frame
    assert abs(events["win"][0] - win_t) < 1e-6, "simulation is not deterministic"
    warp = lambda t: float(np.interp(t, s_grid, v_grid, left=-1.0))
    r = Renderer(MATCH, times, frames, events, TITLE)
    r.ctas = list(V.get("ctas", []))
    if r.ctas:
        r.ctas.append((slow[0] - 0.8, slow[1] + 0.2, "LIKE + KOMMENTAR – WER HAT RECHT?"))
    print(f"winner={events['win'][1]} at {warp(win_t):.1f}s video, total {total:.1f}s, "
          f"slow-mo {slow[0]:.1f}-{slow[1]:.1f}s, lead changes {[(round(warp(t),1), w) for t, w in r.changes]}")

    if "--stills" in sys.argv:
        for name, v in (("start", 0.05), ("t1", 1.2), ("early", 3.0), ("mid", 12.0), ("slowmo", slow[0] + 1.5),
                        ("win", warp(win_t) + 0.05), ("banner", warp(win_t) + 1.4)):
            fi = min(n_frames - 1, int(v * FPS))
            Image.frombytes("RGB", (W, H), r.render(fi)).save(f"{OUT}/still_{name}.png")
        print("stills saved")
        return

    wav = f"{OUT}/{VIDEO_ID}.wav"
    audio.write_wav(wav, audio.build(total, events, warp, slow, r.changes, MATCH.levels, hero=HERO))
    mp4 = f"{OUT}/{VIDEO_ID}.mp4"
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", mp4]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    for fi in range(n_frames):
        ff.stdin.write(r.render(fi))
        if fi % 150 == 0:
            print(f"frame {fi}/{n_frames}  {time.time() - t0:.0f}s", flush=True)
    ff.stdin.close()
    ff.wait()
    os.remove(wav)
    print("done ->", mp4, f"({time.time() - t0:.0f}s)")


if __name__ == "__main__":
    main()
