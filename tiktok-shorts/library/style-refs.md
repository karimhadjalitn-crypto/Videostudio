# Stilziele aus den Referenzvideos

Stand: 2026-12-11. Quellen: zwei Referenzen "Why the Mayor Hated This Road" (`f15b589a…`, 25,0 s; `f9b445f0…`, 29,9 s) und das frühere Referenzvideo "They thought he was crazy" (65,1 s). Ich übernehme den Stil, nicht Figuren, Geschichten, Einstellungen oder Namen aus diesen Videos. Der Kanal wird nicht genannt.

## Messwerte (gemessen mit ffprobe, ffmpeg)

| Merkmal | Referenz A (25 s) | Referenz B (30 s) | Unser Stand (Test15) |
|---|---|---|---|
| Format | 1080x1920 | 1080x1920 | 1080x1920 |
| Bildrate | **60 fps** | **60 fps** | 30 fps |
| Bildfüllung | volles Bild, keine Balken | volles Bild, keine Balken | ca. 71 % Inhalt, Balken oben und unten |
| harte Schnitte | 2 (bei 8,7 s und 16,5 s) | 4 (bei 2,4 s, 7,2 s, 12,2 s, 28,2 s) | 5, alle genau 3 s |
| Einstellungslänge | 8 bis 9 s | 3 bis 5 s | 3 s |
| Lautheit (integriert) | −14,0 LUFS | −14,5 LUFS | kein Ton |
| Lautheitsbereich (LRA) | 2,9 LU | 2,7 LU | - |
| Spitzenpegel | −1,9 dBFS | −1,8 dBFS | - |

Das frühere Referenzvideo "They thought he was crazy" hat über 65 s nur wenige echte Schnitte (5,7 s, 40,8 s und ein Cluster um 52 s).

## Beobachtet (Kontaktbogen, Einzelframes bei 1 s)

**Figuren**
- Stickman mit weißem, rundem Kopf und schwarzer Kontur. Arme und Beine dünn, mit Gelenken und kleinen Händen.
- Kleidung in Farbe und Form: orangene Warnweste und Helm (Bauarbeiter), Kleid (Passantin), Hemd mit Kragen, Anzug mit Krawatte (Bürgermeister), Mütze und Lenkrad (Fahrer).
- Mimik über Augen, Brauen und Mund: schräge Brauen für Ärger oder Skepsis, halb geschlossene Lider für Überdruss, offener Mund bei Schreck.
- Schatten am Boden, lange Schlagschatten bei Sonne.

**Umgebung**
- Landstraße mit Kurven, Fahrbahnmarkierungen, Leitkegeln, Absperrungen, Gräben mit Sandkante.
- Felder: gelber Weizen, grüne Wiesen mit Grasbüscheln, Strohballen, Blumenbeete mit Tulpen und Sonnenblumen.
- Vordergrund und Mittelgrund gefüllt: Traktoren, Autos, Laternen, Strommasten, Zäune, Bäume.
- Hintergrund: Skyline mit Hochhäusern, Stadtrand mit Backsteinhäusern, Wolken am Himmel.
- Flaches, saftiges Licht mit Sonne, weiche Schatten.

**Kamera**
- Breite Vogelperspektive von oben, Kamera fährt die Straße entlang (Dolly).
- Fahrersicht aus dem Auto mit Bewegungsunschärfe und Tiefenunschärfe.
- Schnelle Schwenks mit Bewegungsunschärfe als Übergang (Blur-Wipe).
- Einstellungen laufen lange durch, statt viele harte Schnitte zu setzen.

**Untertitel**
- Weiß, fett, schwarz umrandet, Wort für Wort, mittig im unteren Drittel. Das bleibt so (Vorgabe des Nutzers).

## Abgleich mit unserem Stand

- **Bildrate:** 60 fps in den Referenzen, 30 fps in unserer Pipeline. Entscheidung offen (siehe unten).
- **Schnitte:** Unser Test-Video schneidet alle 3 s. Die Referenzen schneiden alle 5 bis 9 s und nutzen Fahrten. Das ist der Hauptunterschied bei der Dramaturgie.
- **Umgebung:** Unsere Lesezimmer-Kulisse hat eine Wand, einen Boden und wenige Möbel. Die Referenzen füllen jeden Bildbereich mit Details. Das ist der größte Abstand.
- **Figuren:** Form und Kleidung kommen in die Richtung. Die Ausdrucksbewegung ist bereits nah am Stil (vom Nutzer bestätigt).
- **Ton:** Die Referenzen liegen bei ca. −14 LUFS mit kleinem Lautheitsbereich. Das ist die Zielmarke für den Mix.

## Referenz 3: "The Pickpocket Who Gave Everything Back" (58,0 s, 1080x1920, 30 fps)

Messwerte (ffprobe, ffmpeg):
- Bildrate: **30 fps** (anders als die zwei Mayor-Videos mit 60 fps). Unser Stand passt hier.
- Harte Schnitte bei Schwelle 0,25: **10** (bei 5,5 / 12,1 / 14,6 / 20,2 / 24,4 / 32,7 / 37,6 / 40,5 / 47,5 / 52,1 s). Mittlere Einstellung ca. 5,8 s. Bei Schwelle 0,05 viele Treffer durch schnelle Bewegung, die sind keine Schnitte.
- Bildfüllung: volles Bild, keine Balken.
- Lautheit: −16,8 LUFS integriert, LRA 2,6 LU, Spitze −0,4 dBFS. Zielwert der Referenzen liegt damit zwischen −14 und −17 LUFS.

Beobachtet:
- **Umgebung wird erzählt:** Zeitungen mit lesbaren Schlagzeilen, Schilder mit lesbaren Zahlen, die sich von Einstellung zu Einstellung erhöhen (Zähler auf einer Tafel: 100, 200, 300), eine handgeschriebene Karte mit Text. Jedes Requisit stützt den nächsten Schritt der Handlung.
- **Nahaufnahmen von Händen und Gegenständen:** große weiße Handschuhe, eine Münze, ein Brief, ein Geldkasten. Die Kamera folgt der Hand und dem Gegenstand, statt in einer festen Totale zu bleiben.
- **Dichte Stadtkulisse:** Reihen von Häusern mit Schornsteinen, beleuchtete Fenster, Straßenlaternen, Ladenfronten mit Schrift, Berge und Dämmerungsverlauf am Himmel. Bis in den Hintergrund ist alles gefüllt.
- **Licht:** warmes Innenlicht in Läden gegen kühle Dämmerung draußen. Die Farbtemperatur wechselt zwischen Innen und Außen, nicht zufällig.
- **Figuren:** runde weiße Köpfe, dünne schwarze Gliedmaßen, Kleidung mit Form und Farbe (Mantel, Hut, Uniform mit Mütze, Mantel mit Kragen). Die Mimik sitzt im Gesicht: ungläubig, zufrieden, empört.
- **Kamera:** langsame Fahrten, Schwenks zwischen Figur und Requisit, kurze Blur-Übergänge zwischen Einstellungen.

Abgleich mit unserem Stand:
- Unsere Schnitte sind alle 3 s, die Referenz hier alle 5 bis 6 s. Die Schnittlänge ist also nah an der Referenz, aber unser Stil ist noch nicht durch Nahaufnahmen und Requisiten getragen.
- Lesbare Schrift in der Umgebung fehlt bei uns komplett. Das ist ein klarer Punkt für die Umgebungsarbeit.

## Ressourcen (CC0, geprüft am 2026-12-11)

- `@toytown/models` 0.2.0 (npm): CC0 1.0 laut README, 2 000 Dreiecke pro Gebäude, Y-up in Metern, Hausfront in +Z. Enthält Wohnhäuser, Läden, Bank, Schule, Kirche, Bäume, Kleinteile. Passt zum Stadtrand und zur Skyline. Straße, Felder, Fahrzeuge und Leitkegel fehlen darin und müssen anders beschafft oder gebaut werden.
- `fitout-assets` 1.2.0 (bereits verwendet): nur Innenräume.
- Offen: CC0-Pakete für Straßen, Fahrzeuge, Felder und Leitkegel. Ohne sie bleibt die Straßenumgebung ein Eigenbau.
