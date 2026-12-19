"""Build one "Which ball wins?" video.

    python3 make.py            # full render -> output/<id>.mp4
    python3 make.py --stills   # only a few preview frames -> output/still_*.png
"""
import subprocess, sys, time, os
from PIL import Image
import numpy as np
import sim, audio
from sim import Match, SideCfg, FPS, W, H
from render import Renderer

INTRO = 2.1          # seconds of 3-2-1 before the race starts
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")

MATCH = Match(
    left=SideCfg("BLUE", (40, 190, 255), n0=1, n_add=0, p0=1, p_mult=3, drift=140, big="power"),
    right=SideCfg("ORANGE", (255, 125, 25), n0=1, n_add=190, p0=1, p_mult=1, drift=14, big="count"),
    levels=9, hp0=6, hp_mult=3, seed=7,
)
VIDEO_ID = "01_blue_vs_orange"


def main():
    os.makedirs(OUT, exist_ok=True)
    frames, events = sim.run(MATCH)
    total = INTRO + len(frames) / FPS
    n_frames = int(total * FPS)
    print(f"sim done: winner={events['win']}, {n_frames} frames, {total:.1f}s")
    r = Renderer(MATCH, INTRO, frames, events)

    if "--stills" in sys.argv:
        win_t = events["win"][0]
        for name, t in (("intro", 0.9), ("start", INTRO + 0.3), ("early", INTRO + 2.6), ("mid", INTRO + 9.0),
                        ("late", INTRO + 14.2), ("win", INTRO + win_t + 1.4)):
            fi = int(t * FPS)
            im = Image.frombytes("RGB", (W, H), r.render(fi))
            im.save(f"{OUT}/still_{name}.png")
            print("saved", name)
        return

    wav = f"{OUT}/{VIDEO_ID}.wav"
    audio.write_wav(wav, audio.build(total, events, INTRO, MATCH.levels))
    mp4 = f"{OUT}/{VIDEO_ID}.mp4"
    if "--audio-only" in sys.argv:            # swap the soundtrack, keep the rendered picture
        tmp = mp4 + ".tmp.mp4"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", mp4, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", tmp], check=True)
        os.replace(tmp, mp4)
        print("audio replaced ->", mp4)
        return
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", mp4]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    for fi in range(n_frames):
        ff.stdin.write(r.render(fi))
        if fi % 60 == 0:
            print(f"frame {fi}/{n_frames}  {time.time() - t0:.0f}s", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done ->", mp4, f"({time.time() - t0:.0f}s)")


if __name__ == "__main__":
    main()
