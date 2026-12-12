# Auftrag: Ergänzung zu CLAUDE.md

Die festgelegten Entscheidungen, Quellenregeln, roten Linien und der Ablauf stehen in `../CLAUDE.md`. Hier: Plan mit Prüfschritten, technische Prüfliste, Stand.

## Etappen mit Prüfschritt (Etappe zählt erst bei grünem Prüfschritt)

| Etappe | Ergebnis | Prüfschritt |
|---|---|---|
| 1 ✅ | Projektgerüst, Konfiguration, `.env`-Handling | Projekt startet; `.env` in `.gitignore`; Key taucht in keinem Log auf |
| 2 | Quellen-Modul (Quran, Tafsir, Hadith mit Grad) | Für einen Beispielvers und einen Beispiel-Hadith liefert das Modul Text, Referenz und Grad; erfundener Hadith bzw. falsche Versnummer wird abgelehnt (Test) |
| 3 | Verifikations-Tor + Prüfbericht | Test mit absichtlich unbelegter Hadith-Aussage stoppt hart; Test mit unbelegter Nebensache markiert nur |
| 4 | Ton: Stimme wählen, Voiceover mit Timestamps, Aussprache-Wörterbuch, SFX-Bibliothek | Hörprobe-Datei mit den arabischen Begriffen; Dauer-Ausgabe; SFX-Dateien vorhanden |
| 5 | Bausteine + fester Rahmen + Akzentfarbe | Test-Frame je Baustein rendert; Arabisch ohne fehlende Glyphen; Text in Sicherheitszonen |
| 6 | Technische Prüfung als Skript | Skript meldet bewusst fehlerhaftes Test-Video (zu kurz, zu leise) korrekt |
| 7 | Testvideo Surah al-Ikhlas komplett | MP4 im Zielfenster 60,5–65 s; technische Prüfung grün; Prüfbericht vollständig |

## Technische Prüfung (nur das, kein inhaltliches/ästhetisches Urteil)
Dauer im Zielfenster · 1080x1920 · Audiospur vorhanden und nicht übersteuert · Text innerhalb der Sicherheitszonen · arabische Zeichen korrekt (keine fehlenden Glyphen) · keine überlappenden Texte · Quellenzeile in jeder Szene mit religiösem Inhalt.

## Ton-Pipeline
1. Voiceover per ElevenLabs-API mit Wort-/Zeichen-Timestamps (aktuelle Doku und bestes Modell für ruhige Erzählung selbst nachschlagen).
2. Timestamps steuern Wörter, Szenenwechsel, SFX-Zeitpunkte.
3. SFX aus ElevenLabs-Sound-Generierung, einmal erzeugt in `assets/sfx/`.
4. Mix: Voiceover vorn, SFX/Raumton leise, Pegel normalisiert.
5. Ein Take pro Video; neu nur bei technischem Fehler oder Feedback.

## Offene Punkte von Karim
- `assets/character-reference.png` (Strichmännchen-Vorlage)
- Kanalname/Handle (bleibt `@HANDLE`)
- ElevenLabs-API-Key in `.env`
- Remotion-Lizenzfrage vor dem Weiterbauen klären

## Stand
- 2026-12-12: Auftrag erhalten, Referenzvideos analysiert (`REFERENZEN.md`), Skill abgelegt, Regeln in `CLAUDE.md`. Noch kein Code, wartet auf Freigabe von Plan und Annahmen.
- 2026-12-12: Karim: bauen auf dem Windows-Laptop, Unterordner passt. Laptop von der Cloud-Session aus nicht erreichbar (keine Remote-Control-Freigabe), Etappe 1 deshalb hier gebaut, Weiterarbeit per `git pull` auf dem Laptop.
- Etappe 1 grün: `npm run check` (5 Tests: `.env` ignoriert, Vorlage ohne Key, Key nie im Log, klarer Fehler ohne Key, Config-Werte) und Remotion-Smoke-Still 1080x1920 gerendert (in der Cloud mit Chromium; auf Windows ohne Zusatzoptionen zu prüfen).
- Technische Setzung (Claude, nicht von Karim): 30 fps in `config/config.json`, weil Remotion eine Bildrate braucht. Keine inhaltliche Vorgabe, jederzeit änderbar.
- Voraussetzung auf dem Laptop: Node >= 20.12, ffmpeg im PATH (ab Etappe 4/6), `npm install` im Ordner `islam-video-pipeline/`, `.env` aus `.env.example` anlegen.
- Remotion-Lizenz: von Karim noch zu prüfen (remotion.pro/license), bevor kommerziell genutzt wird.
