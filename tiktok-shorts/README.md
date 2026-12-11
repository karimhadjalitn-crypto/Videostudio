# TikTok-Shorts (Remotion + three.js)

## Video "The Teenager Who Ended Rome"

- Quelle: `src/romulus/` (Szenen, Figuren, Untertitel)
- Skript und Fakten: `SCRIPT.md`
- Stimme: `voice/voice.mp3` (ElevenLabs, Valerius), nach `public/romulus/` kopiert
- Wortzeiten: `voice/words.json` (Näherung aus Sprechpausen, nicht wortgenau)
- Hintergrund: `public/romulus/ambient.wav` wird nicht committet. Neu erzeugen:

```bash
ffmpeg -f lavfi -i "aevalsrc=0.10*sin(2*PI*110*t)+0.07*sin(2*PI*165*t)+0.05*sin(2*PI*220*t)*(0.6+0.4*sin(2*PI*0.08*t))+0.03*sin(2*PI*330*t)*(0.5+0.5*sin(2*PI*0.05*t)):s=44100:d=78" -ac 2 -af "afade=t=in:st=0:d=2,afade=t=out:st=75:d=3,lowpass=f=900" public/romulus/ambient.wav
```

## Rendern

```bash
npx remotion render src/index.ts Romulus out/romulus/video.mp4 --codec h264 --crf 18 --concurrency=1 --browser-executable=/opt/pw-browsers/chromium
```

- `--concurrency=1` ist wichtig. Mit mehreren Tabs fotografiert Remotion manchmal Frames, bevor three.js gezeichnet hat. Dann fehlen Figur und Untertitel in einzelnen Frames.
- `--browser-executable` zeigt auf den vorinstallierten Chromium, weil Remotion seinen eigenen Browser nicht laden kann.

## Pipeline, Plan und Status

Siehe `PIPELINE.md`: Regeln, Zielarchitektur, QA-Regeln, Renderzeit, Phasen mit Status und offene Entscheidungen.

## Bekannte Grenzen

- Die Untertitel-Zeiten sind Näherungen. Vor der Veröffentlichung von Hand nachprüfen.
- Steinwände wirken noch ziegelartig.
- Keine Geräusch-Effekte, nur der Hintergrund-Drone. Die Drone verletzt die Regel "keine Musik" und soll ersetzt werden.
- Figuren ohne Rig: Gesicht und Mund sind nicht getrennt animierbar.
- Das Skript ist mit 78 s zu lang. Zielbereich 61 bis 70 s.
- Der Test-Shot `src/test/Shot5.tsx` ist nur für Phase 0 gedacht. Ein fertiges Video gibt es noch nicht.
