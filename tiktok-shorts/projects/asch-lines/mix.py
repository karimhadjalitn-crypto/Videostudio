# Audio bed for the Asch video: voice (0.3 s lead-in), quiet room tone, subtle SFX on the cuts,
# loudness normalised to -16 LUFS. Only ffmpeg; no music.
import subprocess
from pathlib import Path
HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'out' / 'asch'
OUT.mkdir(parents=True, exist_ok=True)
DUR = 67.5
OFF = 0.3
# (time in video seconds, kind)
SFX = [
    (16.9, 'scrape'),   # chair as the room cut comes in
    (21.5, 'whoosh'),   # cut to the building
    (27.8, 'whoosh'),   # cut back into the lab
    (38.4, 'paper'),    # card close-up
    (44.7, 'scrape'),   # back to the room
    (59.9, 'scrape'),   # he stands up at the card
    (62.6, 'paper'),    # the line card
    (63.9, 'whoosh'),   # cut to the street
    (64.9, 'step'), (65.6, 'step'), (66.3, 'step'),
]
def sfx_chain(i, t, kind):
    ms = int(t * 1000)
    if kind == 'scrape':
        src = "anoisesrc=d=0.45:c=white:r=48000:a=0.5,bandpass=f=1400:w=900,afade=t=in:d=0.06,afade=t=out:st=0.25:d=0.2,volume=-26dB"
    elif kind == 'whoosh':
        src = "anoisesrc=d=0.9:c=pink:r=48000:a=0.5,lowpass=f=900,afade=t=in:d=0.3,afade=t=out:st=0.5:d=0.4,volume=-24dB"
    elif kind == 'paper':
        src = "anoisesrc=d=0.5:c=white:r=48000:a=0.5,highpass=f=3500,afade=t=in:d=0.05,afade=t=out:st=0.2:d=0.3,volume=-30dB"
    else:  # step: short soft tap
        src = "anoisesrc=d=0.09:c=brown:r=48000:a=0.8,lowpass=f=500,afade=t=out:st=0.03:d=0.06,volume=-20dB"
    return f"{src},aformat=channel_layouts=stereo,adelay={ms}|{ms}[s{i}]"
chains = [
    f"[0:a]adelay={int(OFF*1000)}|{int(OFF*1000)},aformat=channel_layouts=stereo,volume=1.0[v]",
    f"anoisesrc=d={DUR}:c=pink:r=48000:a=0.4,lowpass=f=420,highpass=f=60,volume=-40dB,aformat=channel_layouts=stereo[amb]",
]
labels = ['[v]', '[amb]']
for i, (t, kind) in enumerate(SFX):
    chains.append(sfx_chain(i, t, kind))
    labels.append(f'[s{i}]')
fc = ';'.join(chains) + ';' + ''.join(labels) + f"amix=inputs={len(labels)}:duration=longest:normalize=0,atrim=0:{DUR},asetpts=N/SR/TB[mix];[mix]loudnorm=I=-16:TP=-1.5:LRA=7[out]"
cmd = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(HERE / 'voice' / 'voice.mp3'),
       '-filter_complex', fc, '-map', '[out]', '-ar', '48000', '-c:a', 'pcm_s16le', str(OUT / 'mix.wav')]
subprocess.run(cmd, check=True)
print('mix written', OUT / 'mix.wav')
