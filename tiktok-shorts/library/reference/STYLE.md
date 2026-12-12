# STYLE.md: Wie die Referenzvideos gebaut sind

Eigene Beschreibung in meinen Worten, aus den Standbildern im Atlas (`library/reference/<kategorie>/`) und aus Bewegungssequenzen. Die Bilder selbst sind fremdes Material und nicht im Repo (siehe `.gitignore`). Index mit Zeiten: `library/reference/INDEX.md` (lokal).

Quellen:
- `Pickpocket` (58 s, 1080x1920, 30 fps)
- `Mayor` A und B (25 s und 30 s, 1080x1920, 60 fps). Dieselbe Welt, zwei Teile. Datei A ist beim Upload leicht beschädigt: der Decoder meldet fehlerhafte Pakete am Ende, die letzten Sekunden sind nur eingeschränkt lesbar.
- `They thought he was crazy` (65 s, 1080x1920, 30 fps)

Was ich nicht sicher weiß: die genaue Rendertechnik. Die Welt wirkt wie eine echte 3D-Szene mit Perspektive, Tiefe und Lichtverlauf. Die Figuren wirken wie 2D-Zeichnungen, die in diese Szene gesetzt sind. Das bestätige ich nicht mit einem Rendertest, sondern nur mit dem Sehen.

## 1. Figuren

**Kopf.** Ein großer, heller Eier- oder Bohnenkopf. Im Verhältnis zum Körper etwa ein Drittel der Gesamthöhe. Weiß bis hellgrau, leicht glänzend. Außen eine dicke, fast schwarze Kontur, die über die ganze Figur gleich dick bleibt.

**Gesicht.** Gezeichnet, nicht modelliert. Augen als kleine Punkte oder Striche, bei Wut ein Strich über den Augen, bei Schock weit offene runde Augen. Brauen als dicke schwarze Striche. Mund als eine einfache Form, bei Freude offen mit Zähnen, bei Ärger ein Strich. Schnurrbart bei einigen Figuren (Bürgermeister). Haar als schwarze Form mit Volumen auf dem Kopf (Dieb, Wachmann), bei den Passanten als braune Kappe oder Hut.

**Körper.** Dünne schwarze Strich-Beine mit kleinen runden Gelenken und abgerundeten Schuhen. Dünne Arme, die Hände sind weiße, runde Handschuhe ohne Finger. Der Rumpf ist ein kleiner, klar geformter Mantel, Jacke oder Uniform, der über den Strichen sitzt.

**Kleidung** (jede Figur eigenes Design, keine Farbklone):
- Trenchcoat, hellbraun, mit Kragen, Gürtel und Hut mit Krempe (Dieb, Passant)
- Polizei- oder Wachuniform in Marineblau mit Goldknöpfen, Sternabzeichen am Mützenrand, goldene Litzen
- Hi-Vis-Weste in Orange mit Bauhelm (Straßenarbeiter)
- Grüne oder hellblaue Jacke, Hosen in Kontrast (Passanten)
- Rote Kleidung für Frauen (Rock, Mantel)
- Schwarzer Anzug mit Krawatte und Brille (Bürgermeister, Beamter)
- Die Figuren tragen Schmuck, Ketten, Brillen und Knöpfe als Details. Die Details sind klein, aber immer sichtbar.

**Bewegung.** Schritt-Zyklus im Seitenprofil mit deutlichem Schwingen der Arme. Die Köpfe wippen beim Gehen leicht, nicht stark. Die Figuren reagieren durch Kopfdrehung und Augenblick: die Augen gehen zuerst, dann der Kopf. Mimik wechselt über einige Frames, nicht als Sprung. Wenn eine Figur spricht, öffnet sich der Mund in kurzen Stufen, und die Brauen bewegen sich mit.

## 2. Umwelt

**Dichte.** Nirgends leere Flächen. Straßen mit Laternen, Pollern, Briefkästen, Leitkegeln, Blumenbeeten, Autos, Schilder, Markisen. Innenräume mit Papieren, Tassen, Tellern, Kalendern, Plakaten, Karten, Schlüsseln, Kisten. Die Dichte steigt zum Vordergrund.

**Material.** Holzdielen mit sichtbaren Fugen und Abnutzung. Backstein mit weißen Fugen. Kopfsteinpflaster. Tapete mit Muster, rot-weiß karierte Tischdecken. Farben sind kräftig, bei den Passagen sehr satt (Mayor), in den Innenräumen eher gedämpft mit warmen Holztönen (Pickpocket).

**Schrift in der Welt.** Lesbare Schrift auf Props, die zur Geschichte gehört: Zeitungsschlagzeilen (THE GENTLEMAN THIEF STRIKES AGAIN), Tafeln (WALLETS RETURNED 100 / 200 / 300), Ausweis (CITY IDENTITY CARD, 14 ELM STREET), Notizzettel (Found this. Be more careful.), Schilder an Geschäften (HARBOUR SWEETS, KETTLE).

**Diorama.** Die Mayor-Videos haben eine Miniatur-Landschaft auf einem Tisch, mit Feldern und Straßen aus Holz oder Plastik, die im Thronsaal stehen. Das ist ein Erzählmittel: die Welt als Spielzeug.

## 3. Licht

**Warm gegen kalt.** Innenräume werden von einer warmen Lampe oder Kerze beleuchtet (Orange, hohe Sättigung). Draußen bei Nacht blau und kühl mit wenigen warmen Fenstern. Die Kontraste zwischen Kerzenlicht und Mondlicht tragen die Stimmung.

**Fensterlicht.** Helle Fenster mit Vorhängen und Schatten, der durch die Fenster in den Raum fällt.

**Himmel.** Tageszeitabhängig: blau mit dicken, weißen Wolken (Mayor), Abendrot mit Lichtstrahlen (Pickpocket), Nachthimmel mit Mond und dunkelblauen Bergen (Pickpocket, Crazy).

**Tiefe.** Hintergrund wird mit Dunst oder Verwaschung kühler und unschärfer. Im Vordergrund liegen Dinge unscharf (Props, Blumen).

## 4. Kamera

**Weite Fahrten.** Die Kamera fährt an der Straße entlang, leicht seitlich versetzt, die Straße läuft in die Bildmitte. Sie folgt dem Auto oder der Figur.

**Blick aus dem Auto.** Die Kamera sitzt tief, fast in Motorhaubenhöhe, und schaut über die Motorhaube oder den Fahrersitz nach vorn.

**Schnelle Schwenks mit Bewegungsunschärfe.** Kurze Schnitte zwischen zwei Blickwinkeln mit Wischen. Der Hintergrund wird über mehrere Frames stark verwischt, und dann kommt das nächste Bild scharf.

**Nahaufnahme auf Props.** Schlüssel, Karten, Ausweise, Schilder: nah an der Oberfläche, mit unscharfem Vordergrund.

**Kamera hält Abstand.** Bei Gruppen wird eher aus der Entfernung gefilmt, die Gruppe steht im Bild und die Kamera bewegt sich seitlich.

## 5. Schnitt und Rhythmus (vor Ort gemessen, siehe `library/style-refs.md`)

- Harte Schnitte bei Ortswechseln.
- Zwischen den harten Schnitten Kamerabewegung, die ohne Ruhe durchläuft.
- Untertitel wortweise, weiß, fett, mit schwarzer Kontur, unten im Drittel. Das Wort erscheint, wenn es gesprochen wird, und bleibt kurz stehen.

## 6. Was ich daraus für den eigenen Stil ableite (noch ohne Bau)

1. Figur: heller Bohnenkopf mit dicker Kontur, gezeichnetes Gesicht, dünne Gliedmaßen mit Gelenken, klar gebaute Kleidung mit Knöpfen, Kragen, Gürtel und einem Hut oder einer Mütze.
2. Umwelt: jede Fläche mit Material, Abnutzung und Schrift. Jeder Raum mit Dichte wie in den Atlas-Bildern, mindestens sechs bis zehn kleine Objekte pro Blickfeld.
3. Licht: eine warme Hauptlampe gegen kühle Umgebung, Tiefe über Dunst und Unschärfe im Vorder- und Hintergrund.
4. Kamera: mindestens eine Fahrt oder ein Schwenk pro Szene, ein Blick aus einem Auto oder über eine Schulter, ein Makro auf einen Prop.
5. Bewegung: Gehen im Seitenprofil, Kopf folgt den Augen, Mimik wechselt über Frames, Bewegungsunschärfe bei schnellen Schnitten.

## 7. Offen

- Bewegung nur über kurze Sequenzen (2 s pro Video). Für die volle Animations-Analyse bräuchte ich mehr Sequenzen, z. B. Gestik beim Greifen, Sprechen, Sitzen.
- Die Mayor-Datei A ist beschädigt (siehe oben). Die Bilder daraus sind trotzdem gültig, aber die letzten Sekunden fehlen eventuell.
