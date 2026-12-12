# Auftrag: Ergänzung zu CLAUDE.md

Die festgelegten Entscheidungen, Quellenregeln, roten Linien und der Ablauf stehen in `../CLAUDE.md`. Hier: Plan mit Prüfschritten, technische Prüfliste, Stand.

## Etappen mit Prüfschritt (Etappe zählt erst bei grünem Prüfschritt)

| Etappe | Ergebnis | Prüfschritt |
|---|---|---|
| 1 | Projektgerüst, Konfiguration, `.env`-Handling | Projekt startet; `.env` in `.gitignore`; Key taucht in keinem Log auf |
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
