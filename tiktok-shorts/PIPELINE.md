# Pipeline und Arbeitsplan

Stand: 2026-12-11. Dieses Dokument wird bei jeder Phase aktualisiert. Der Status steht in Abschnitt 6.

## 1. Ziel und feste Regeln

- Format: Hochformat 1080x1920, 30 fps, Länge **61 bis 70 s**, nie unter 61 s.
- Themen: Education und Psychologie (Kurzvideos). Das aktuelle Video "The Teenager Who Ended Rome" ist ein Test und kein Zielformat.
- **Keine Musik.** Nur Voiceover, Ambient und dezente SFX. Der Voiceover hat immer Vorrang (Ducking der anderen Ebenen).
- **Nicht anfassen:** Titel, Stimme (Voiceover) und Untertitel-Look. Der Nutzer hat sie gelobt.
- **Qualität vor Geschwindigkeit und vor Sparsamkeit.** Qualität wird nie still gesenkt. Wenn etwas nicht reicht, wird das gemeldet.
- **Budget 0 €.** Keine kostenpflichtigen Generierungen oder Abos ohne ausdrückliche Freigabe.
- **Kein Video ohne ausdrückliche Freigabe.** Test-Shots und Renders nur auf ausdrückliche Anweisung. Videos werden nicht verschickt, bevor der Nutzer es sagt.
- **Prüfung ist technisch, nicht inhaltlich.** Ich prüfe Länge, Auflösung, fps, Sync, Render-Fehler, fehlende Frames, Audio-Pegel und die QA-Regeln aus Abschnitt 4. Ob der Inhalt gut oder schlecht ist (Stil, Witz, Spannung), beurteilt der Nutzer. Sein Feedback verwende ich zur Verbesserung.
- Fakten: Nur belegte Effekte und Studien. Quelle pro Behauptung in `script.md`. Nichts aus dem Gedächtnis ohne Prüfung.

## 2. Ist-Zustand (geprüft am 2026-12-11)

**Vorhanden**
- `src/romulus/`: 20 Szenen (`scenes.tsx`), Bühne mit Licht, Wänden, Boden, Himmel, Säulen, Staub, Vögeln (`stage.tsx`), Untertitel und Hauptkomposition (`Romulus.tsx`), Schnittzeiten aus Sprechpausen (`data.ts`).
- `src/prep/`: Figurenzeichnung auf Canvas (`characters.ts`, Bohnenkopf, Strichkörper, seit Phase 0 mit Ausdruck `grin`), Texturen (`textures.ts`).
- `src/test/Shot5.tsx`: 5-s-Test-Shot aus Phase 0.
- `voice/`: Stimme (ElevenLabs, Valerius), Wortzeiten (`words.json`, Näherung), Generator `make_words.py`.

**Nicht vorhanden**
- Keine Bibliothek (`library/`), keine Shotliste (`shotlist.json`), kein Shot-Cache, kein QA-Skript, keine Einzel-Shot-Renders.
- Figuren sind statische Bilder. Gesicht, Mund, Augen und Arme lassen sich nicht getrennt animieren. Die einzige Bewegung ist ein Wippen (Sinus).

**Bekannte Mängel**
- Wände und Umgebungen sind flach und wirken ziegelartig. Der Raum ist im Test-Shot fast schwarz.
- Das Licht trägt die Szene nicht. Die Laterne im Test-Shot wirkt als harte Scheibe.
- Die Ambient-Drone (`ambient.wav`, nicht committet) verletzt "keine Musik". Sie soll durch Raumklang und SFX ersetzt werden.
- Das Skript hat 194 Wörter in 77,95 s. Das ergibt etwa 2,5 Wörter pro Sekunde. Für 61 bis 70 s braucht man 152 bis 174 Wörter bei gleichem Tempo. Die Länge ist daher nicht eingehalten.
- Untertitel-Zeiten sind Näherungen aus Sprechpausen, nicht wortgenau.

## 3. Zielarchitektur

```
library/
  characters/   # Rigs mit Emotions-Set (Brauen, Lider, Mund getrennt), Gesten, Walk/Sit/Talk. Eine Datei je Figur
  props/        # erkennbare Props, an Position und Funktion gebunden
  environments/ # Baukästen: Innenraum, Straße, Park, Schnee, Labor ... (mindestens 5 pro Video)
  animations/   # wiederverwendbare Clips: gehen, nicken, erschrecken, lachen, greifen, zeigen
  cameras/      # Presets: Dolly, Orbit, Schwenk, Handheld, Totale, Nah, Detail, Over-the-shoulder
  lighting/     # Presets: Nacht kalt, Laterne warm, Tag, Dämmerung, Herbst, Schnee, Innen
  fx/           # Dampf, Schnee, Staub, Funken, immer an eine Quelle gebunden
  index.json    # Tags für die Suche
projects/<video-name>/
  script.md      # Voiceover und Quelle je Behauptung
  shotlist.json  # pro Shot: id, Dauer, Zweck (ein Satz), Beat, Environment, Figuren mit Aktion/Emotion, Kamera, Licht, Untertitel-Chunk
  shots/         # gerenderte Einzel-Shots (.mp4, gleiche Größe, fps, Encoder)
  out/           # finaler Render
```

**Regeln**
1. **Bibliothek zuerst.** Für jeden Shot erst in `library/` suchen (über `index.json` und Tags). Nur wenn nichts passt, neu bauen und danach einsortieren.
2. **Shot-Cache.** Hash aus Shotlist-Eintrag und Asset-Versionen. Gleicher Hash heißt nicht neu rendern. Ändert sich ein Shot, wird nur dieser neu gerendert.
3. **Render pro Shot** als .mp4 mit gleicher Größe, fps und Encoder. Zusammenfügen per ffmpeg concat mit `-c copy`, danach Audio mit `-c:v copy`. Temporäre Datei mit `.mp4`-Endung, erst nach Exit-Code 0 umbenennen. Überblendungen innerhalb der Shot-Dateien rendern.
4. **Günstig prüfen, dann voll rendern.** Pro Shot zuerst 2 bis 3 Standbilder an den inhaltsreichsten Momenten. Erst danach der ganze Shot. Danach Kontaktbogen aller Shots.
5. **Automatische QA** vor dem Export (siehe Abschnitt 4).

## 4. Technische QA-Regeln (Skript, noch nicht gebaut)

Das Skript meldet Fehler und lässt nichts still durch.

- Länge 61 bis 70 s.
- Auflösung 1080x1920, 30 fps, Audio vorhanden.
- Keine Durchdringung von Boden oder Objekten, keine Teleports (per Szenendaten prüfbar).
- Jede Figur hat in jedem Shot eine Handlung oder einen Ausdruckswechsel. Wippen allein zählt nicht.
- Die Kamera bewegt sich in jedem Shot, außer Standbild-Shots sind markiert.
- Kein Shot länger als etwa 3,5 s ohne neue Information.
- Mindestens 5 Environments.
- Keine zwei Figuren mit identischem Design.
- Harte Schnitte höchstens 8.
- Untertitel-Chunks synchron zur Voiceover (Toleranz festlegen).
- Lautheit: Voiceover-Pegel unverändert gegenüber dem akzeptierten Mix (Vergleich mit dem bestehenden Stand).

## 5. Renderzeit und Hardware

- Gemessen am 2026-12-11: 5 s Test-Shot in 32 s Wandzeit, also etwa 6,4 s pro Videosekunde (`--concurrency=1`, SwiftShader, 4 CPUs).
- Für 65 s wären das etwa 7 Minuten. Frühere Messung: 78 s in etwa 9 Minuten.
- Realistisch, daher kein Grund für kostenpflichtige Cloud-GPU. Die Renderzeit ist nicht der Engpass.
- Kein GPU, kein Blender, kein trimesh, Chromium 158 (WebGL2 über SwiftShader). faster-whisper ist installiert, aber ohne Modell, weil huggingface.co gesperrt ist.

## 6. Arbeitsplan und Status

| Phase | Inhalt | Prüfkriterium | Status |
|---|---|---|---|
| 0 | Bestehende Pipeline lesen, Rechner prüfen, Annahmen, Test-Shot (5 s) mit Renderzeit | Test-Shot zeigt Tiefe, Licht, Kamerafahrt, Figur mit Handlung und Ausdruckswechsel | **Teilweise.** Renderzeit gemessen. Kamera und Ausdruckswechsel funktionieren. Tiefe und Licht schwach, keine Handlung. Kriterium nicht erfüllt |
| 1 | Referenzanalyse | Analyse dokumentiert, mit Stilmerkmalen und Dramaturgie | **Teilweise.** Kontaktbögen über alle 65 s gesichtet. Schnittzahl, Lautheit und Ton nicht gemessen |
| 2 | Figuren-Rig mit Emotions-Set und 8 Basis-Animationen | Kontaktbogen mit 6 verschiedenen Figuren und 8 Ausdrücken, keine Klone | **Technisch erfüllt (Standbild).** `src/rig/`: 6 Figuren, 8 Ausdrücke, 8 Animationen als Posen. Bekannt: Denken-Pose erreicht das Kinn nicht (keine Arm-IK). Wie gut die Figuren aussehen, beurteilt der Nutzer |
| 3 | 2 Environments mit Licht- und Kamera-Presets | Derselbe Raum mit 3 Kameras und 2 Lichtstimmungen wirkt deutlich verschieden | **Teilweise.** `src/env/Lesezimmer.tsx`: 1 Raum aus CC0-Assets, 3 Kameras und 2 Lichtstimmungen (6 Standbilder, Kamera-Vorzeichen korrigiert). Nur 1 Environment statt 2. Wände sind Ebenen ohne Decke |
| 4 | Shotlist-Format, Shot-Cache, Concat und Audio, QA-Skript, Story-Bauplan als Vorlage | Änderung an einem Shot rendert nur diesen (Log-Beweis). QA findet absichtlich eingebaute Fehler | **Offen** |
| 5 | Test-Video 15 bis 20 s mit Hook, einem Eskalations-Beat und Reveal | Kontaktbogen und Standbilder an den Nutzer. Volles Video erst nach Freigabe | **Offen, nur nach ausdrücklicher Freigabe** |
| 6 | Abnahme durch unabhängige Prüfung der technischen Checkliste (Abschnitt 4) | Keine offenen technischen Mängel | **Offen.** Inhaltliche Abnahme macht der Nutzer |

### Story-Bauplan für 61 bis 70 s (Vorlage)

| Zeit | Beat | Pflicht |
|---|---|---|
| 0 bis 3 s | Hook | Mitten in der Handlung. Frage oder Widerspruch. Kein Intro |
| 3 bis 10 s | Setup | Eine Hauptfigur, ein Ort, ein konkretes Problem |
| 10 bis 45 s | 3 Eskalations-Beats | Konzept als Handlung zeigen. Pattern Interrupt alle 8 bis 12 s |
| 45 bis 58 s | Reveal | Auflösung des offenen Fragens. Fachbegriff und Quelle erst jetzt |
| 58 bis 68 s | Payoff | Übertragung auf den Zuschauer. Letzter Satz oder Bild führt zum Anfang zurück |

Der Bauplan ist eine Vorlage. Inhaltlich entscheidet der Nutzer.

## 7. Offene Entscheidungen

1. **Assets. Entschieden am 2026-12-11:** CC0 für Umgebungen und Props, Rig für Figuren selbst. Umgesetzt mit dem npm-Paket `fitout-assets` 1.2.0 (Poly Haven, CC0 1.0), Details in `LICENSES.md`. Draußen-Umgebungen (Wald, Schnee, Straße) fehlen im Paket und sind offen.
2. **Länge und Stimme.** Skript kürzen (152 bis 174 Wörter) und neu einsprechen (ElevenLabs-Credits, Budget 0 €, braucht Freigabe). Oder die bestehende Stimme auf 61 bis 70 s beschleunigen (ändert die Stimme, widerspricht "nicht anfassen").
3. **Ambient.** Die Drone ersetzen (Empfehlung) oder als Hintergrund akzeptieren.
4. **ElevenLabs-Lizenz.** Kommerzielle Nutzung im Plan des Nutzers ist nicht geprüft.

## 8. Befehle

Video rendern (nur nach ausdrücklicher Freigabe):

```bash
npx remotion render src/index.ts Romulus out/romulus/video.mp4 --codec h264 --crf 18 --concurrency=1 --browser-executable=/opt/pw-browsers/chromium
```

Standbild (ohne Freigabe erlaubt, aber nur zum Prüfen):

```bash
npx remotion still src/index.ts Shot5 out/test/still_60.png --frame=60 --browser-executable=/opt/pw-browsers/chromium
```
