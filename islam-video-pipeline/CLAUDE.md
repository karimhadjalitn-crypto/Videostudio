# Islam-Video-Pipeline: Regeln für jede Session

Eigenständiges Projekt. Nichts mit der Psychologie-Video-Pipeline oder der Arabisch-Lern-App im Repo-Wurzelverzeichnis vermischen, nichts von dort importieren.
Vollständiger Auftrag: `docs/AUFTRAG.md`. Referenz-Analyse: `docs/REFERENZEN.md`. Skill: `.claude/skills/islamic-quranic-research/SKILL.md`. Feedback von Karim: `feedback.md` (bei JEDEM Video anwenden).

## Arbeitsweise
- Mit Karim Deutsch. Videos komplett Englisch (Voiceover, Bildtexte, Untertitel). Arabisch nur als Quran-/Hadith-Originaltext im Bild.
- Erst Annahmen nennen, dann bauen. Bei Unklarheit fragen; bei mehreren Auslegungen vorlegen. Einfachere Alternative zuerst nennen.
- Minimaler Code, keine spekulativen Features. Bausteine einmal bauen, dann wiederverwenden.
- Erst Erfolgskriterien/Plan mit Prüfschritt je Etappe, dann abarbeiten. Etappe fertig = Prüfschritt grün.
- Ehrlichkeit: Nichts als geprüft behaupten, was nicht geprüft wurde. Nicht Verfügbares sofort melden.
- Ziel-Umgebung: Windows-PC. Keine Linux-only-Annahmen (Pfade, Shell, Tools).
- ElevenLabs-Key nur in `.env` (in .gitignore), nie in Code, Logs oder Repo.

## Festgelegt (nicht neu verhandeln)
- 9:16, 1080x1920, MP4 H.264+AAC; TikTok + Reels; Sicherheitszonen beider Oberflächen beachten.
- Länge immer knapp über 60 s: Ziel 61–63 s, harte Grenzen 60,5–65 s. Über das Skript steuern, nie über Leerlauf.
- Stimme: ElevenLabs, Englisch, ruhig, tief, männlich, erzählend. Einmal per API aus der Stimmenliste wählen, in 1 Satz begründen, als Standard in die Konfiguration. Nicht pro Video neu wählen.
- KI-Stimme spricht NIE Quran/arabische Hadith-Texte. Nur englische Übersetzung/Erklärung. Arabische Namen/Begriffe per Aussprache-Wörterbuch absichern, Hörprobe-Datei.
- Keine Musik. SFX erlaubt (Whoosh, Klick, Ticks, Natur, leiser Raumton ohne Melodie/Rhythmus), einmal erzeugen nach `assets/sfx/`, wiederverwenden. Voiceover vorn, Pegel auf Plattform-Standard.
- Look: fester Rahmen (Schriften, Raster, Quellenzeile, Animationssprache) + eine Akzentfarbe je Video, dunkler Hintergrund.
- Remotion (React); Wort-Timing aus ElevenLabs steuert die Animation.
- Quran: Sahih International (einzige Übersetzung), Arabisch Uthmani aus geprüfter Quelle.
- Themen: Karim gibt vor ODER `ideas` liefert 5–10 Vorschläge mit Quellenlage.
- Keine Zwischenfreigaben. Ende: starker Schlusssatz + leiser CTA (max. 1 Satz, Follow oder Save) + `@HANDLE` (Platzhalter in Konfiguration).
- Erstes Testthema: Surah al-Ikhlas (112), alles selbst recherchiert und belegt, nichts aus dem Gedächtnis.

## Quellen-Regeln (hart)
- Ahlus-Sunnah wal-Jama'a. Jeder Vers-/Hadith-Text programmatisch aus geprüfter Quelle, nie frei getippt.
- Quran: Referenz Sure:Vers gegen Quelle prüfen. Lehre im Video muss durch Tafsir Ibn Kathir belegt sein (wörtliches Zitat + exakte Vers-Referenz im Prüfbericht, keine Paraphrase). Ikhtilaf-Prüfung nach Skill; legitime Meinungsverschiedenheit nicht als einzige Position darstellen.
- Hadith: nur Sahih/Hasan. Quelle, Nummer, Grad klein im Video. Grad aus genannter Klassifikation mit Gelehrtenname (Bukhari/Muslim = Sahih; alle anderen Sammlungen mit Gelehrtennamen belegen). Arabisch+Englisch aus Quelle. Erklärung nur aus anerkannten Gelehrten/Sharh mit Name+Werk, keine eigenen Urteile.
- Modern-akademische Behauptungen (z. B. Ringstruktur-Analysen, "Muster", Zahlen) nur, wenn klassische Quellen sie stützen. Zählungen/Struktur selbst nachrechnen.
- HARTER STOPP, kein Render, wenn Hadith-Grad, Tafsir-Beleg oder relevanter Ikhtilaf nicht sauber belegbar. Genau melden, was fehlt. Alles andere: nicht stoppen, im Prüfbericht markieren.
- Pflicht pro Video: `output/<video-slug>/pruefbericht.md` (Aussage → Quelle → Referenz/Link → Grad → Tafsir-Zitat → Status belegt/markiert) + Liste "Markiert, bitte selbst prüfen".

## Figuren und rote Linien
- Menschen nur als Strichmännchen nach `assets/character-reference.png`. Ohne dieses Bild keine Figuren zeichnen, Karim fragen.
- Frauen vollständig bedeckt mit Kopftuch, keine Körperformen.
- NIE Propheten, Sahaba, Engel (auch nicht als Silhouette/Schatten/Symbol). Keine Darstellung Allahs. Tiere nur als schlichte Symbole ohne Augen/Mund/Gesicht. Orte/Objekte nur mit Quellenbezug, ohne erfundene Details.

## Bausteine (nur bei Bedarf bauen, aber wiederverwendbar)
WordReveal, VersePanel, SourceLine, Counter, StickFigureScene, AnimalIcon, EndCard, Diagram.

## Befehle und Ablauf
`ideas`, `make "<Thema>"`: Recherche → Skript (61–63 s) → Verifikations-Tor → Voiceover+Timestamps+SFX → Szenenplan → Render → NUR technische Prüfung (Dauer, 1080x1920, Audio vorhanden/nicht übersteuert, Text in Sicherheitszonen, arabische Glyphen korrekt, keine überlappenden Texte, Quellenzeile in jeder religiösen Szene) → MP4 + Prüfbericht. Ein Voiceover-Take pro Video; Neuerzeugung nur bei technischem Fehler oder Feedback. Inhaltliches/ästhetisches Urteil gibt Karim.

## Offen (von Karim)
`assets/character-reference.png`, Handle, ElevenLabs-Key, ggf. Remotion-Lizenzfrage vor dem Weiterbauen klären.
