# Quran-Wortschatz 📖

Lern-App für die **Vokabeln des Quran** – jeden Tag ein paar neue Wörter, die
häufigsten zuerst. Dazu die Grundgrammatik, die man zum Erkennen der Wörter braucht.

## Quran-Teil (Tabs Heute · Wörter · Grammatik)

- **1008 Wörter**, nach Häufigkeit im Quran sortiert (Quranic Arabic Corpus),
  in vier Stufen: sehr häufig (100×+), häufig (30–99×), mittel (10–29×), selten (unter 10×),
  dazu die **eigene Liste** (`data/quran-list.js`, 216 Wörter).

### Lernlogik (seit Version 9)

- **Reihenfolge:** erst alle Wörter nach Häufigkeit (Rang 1 bis 1008), danach
  die eigene Liste in ihrer Reihenfolge. Doppelte (ein Wort in beiden Teilen)
  sind gewollt und werden getrennt gelernt.
- **Täglich 5 neue Wörter** (Einstellungen → „Neue Wörter pro Tag“). Ein neues
  Wort kommt zuerst als **Lernkarte** (Arabisch, Deutsch, Formen), dann wird es
  in **beiden Richtungen** abgefragt: *Arabisch → Deutsch* und *Deutsch → Arabisch*.
  Die Richtung steht oben auf der Karte. Bewertet wird selbst: umdrehen, dann
  „Wusste ich nicht“ / „Wusste ich“ (Tastatur: Leertaste/Enter = umdrehen,
  1 = nicht gewusst, 2 = gewusst).
- **Gekonnt** ist ein Wort erst nach **3 richtigen Antworten**, mindestens eine
  in jede Richtung, und die entscheidende Antwort kommt an einem **späteren Tag**
  als die erste richtige (nicht an einem Tag, an dem das Wort falsch war).
  Nach dem ersten Tag hat ein Wort also typischerweise 2 richtige Antworten und
  ist noch „in Arbeit“.
- **Falsch:** der Zähler dieser Richtung sinkt um 1 (nicht unter 0), die Frage
  kommt in derselben Runde nach ein paar Karten wieder.
- **Tagesrunde (Pflicht):** die neuen Wörter des Tages plus die
  **Wiederholungsfragen** der Wörter in Arbeit (jedes Wort in Arbeit ist jeden
  Tag dran, bis es gekonnt ist; beide Richtungen; höchstens 30 Fragen am Tag,
  der Rest kommt am nächsten Tag). Ein verpasster Tag stapelt sich nicht.
- **Vorarbeiten:** Auf „Heute“ lassen sich jederzeit beliebig viele weitere neue
  Wörter lernen (1–20 pro Durchgang, auch mehrmals). Es sind die nächsten noch
  nicht gelernten Wörter; der Plan des nächsten Tages bringt danach wieder 5 neue.
- **Wiederholen (freiwillig):** nur gekonnte Wörter, in wachsenden Abständen
  (3, 7, 14, 30, 60, 120 Tage). Wird ein gekonntes Wort falsch beantwortet,
  ist es wieder „in Arbeit“ und kommt ab dem nächsten Tag in die Tagesrunde.
- **Jede Karte zählt für sich:** Fortschritt gilt nur für genau das gelernte
  Wort – nicht für andere Formen und nicht für das gleiche Wort im anderen Teil.
  „Fortschritt“ zeigt ehrliche Zahlen: gekonnt, in Arbeit, noch neu, Tage in Folge.
- **Verben:** Vergangenheit und Gegenwart werden immer zusammen abgefragt und
  sind beschriftet. Der Masdar steht nur zur Info auf der Rückseite, ebenso der
  Plural bei Nomen; beides wird nicht abgefragt.
- **Neustart:** Beim ersten Start von Version 9 wurde der alte Quran-Fortschritt
  auf null gesetzt (Grammatik und Alltagsteil bleiben). Der alte Stand liegt
  unverändert im Speicher unter `arabisch_lernen_v1_backup_v8`. Eine
  Sicherungsdatei aus der Zeit davor übernimmt beim Laden nur die Grammatik.
- **Karte:** Wort in uthmanischer Schreibweise wie im Mushaf, deutsche Bedeutung.
- **Grammatik:** 24 kurze Lektionen (Präfixe & Suffixe, Verbkonjugation,
  Nomen-Grundlagen) mit Quran-Beispielen und Übungen.
- **Schrift:** KFGQPC Uthmanic Script Hafs (King Fahd Complex), in der App eingebettet.
- Daten: `data/quran-vocab.js`, `data/quran-grammar.js`. Fortschritt nur lokal (localStorage).

## Alltagsarabisch (Tab „Mehr")

Der bisherige Teil der App bleibt unter „Mehr“ erreichbar (ohne Sprachausgabe).
Die folgende Beschreibung gilt für diesen Teil.

---

Eine schlichte, übersichtliche Lern-App für Arabisch (**Fuṣḥā** und Sprechform „nah an Fuṣḥā"),
aufgebaut aus deinem Lehrbuch und deiner eigenen Vokabelliste.

Karteikarten · Multiple-Choice-Quiz · Satzstrukturen · Fortschritts-Tracking mit
Wiederholungssystem · eigene Wörter hinzufügen · installierbar als App (offline).

---

## Was drin ist

- **1309 Vokabeln im Alltagstrakt** – das Lehrbuch, deine 100 Wörter und der
  große Ausbau vom September, alles zusammengeführt
  (288 Verben, 625 Nomen, 182 Adjektive, 28 Zahlen, 79 Wendungen,
  Präpositionen, Konjunktionen, Fragewörter).
- **100 Satzmuster** mit Wort-für-Wort-Übersetzung.
- **20 Redewendungen** und eine vollständige Verb-Konjugationstabelle.
- Jede **Verb-Karte** zeigt **Vergangenheit + Präsens + Zukunft + Befehlsform** zusammen
  (Befehlsform = Imperativ/صيغة الأمر, z. B. ذَهَبَ → **اِذْهَبْ** „geh!“).
- Jede Karte zeigt **Fuṣḥā (mit Harakat)** und die **Sprechform**.
- Jede **Nomen-Karte** zeigt **Einzahl + Mehrzahl** und das **Genus**,
  jede **Adjektiv-Karte** die **männliche und weibliche Form**.
- Wo es einen Sonderfall gibt (Zahl-Kongruenz, Anrede an eine Frau, zweite
  Bedeutung), steht ein **kurzer Hinweis** unter der Antwort.
- Wo möglich ein **Beispielsatz** auf der Karte, mit hervorgehobenem Wort (aus den 100 Satzmustern).

### Decks
- Verben (288)
- Familie und Menschen (42)
- Haus und Alltag (62)
- Essen und Trinken (60)
- Orte und Reisen (68)
- Religion und Moschee (62)
- Studium und Arbeit (58)
- Körper und Gesundheit (62)
- Natur, Wetter und Dinge (59)
- Adjektive (165)
- Präpositionen & Orte (24)
- Konjunktionen (20)
- Fragewörter & Pronomen (25)
- Meine Wörter (38)
- Zahlen (30)
- Farben (15)
- Zeit und Kalender (28)
- Kleidung (14)
- Berufe (14)
- Höflichkeit und Gespräch (32)
- Tiere (24)
- Stadt und Einkaufen (28)
- Technik und Medien (23)
- Gefühle und Charakter (31)
- Kleine Wörter (37)

Dazu ein Stern-Deck **„Mein Wortschatz"** (deine 100 Vokabeln) und **„Schwierige Wörter"**
(automatisch aus deinen Fehlern).

---

## Nutzung

Die App ist eine reine Webseite (kein Server, keine Anmeldung). Dein Fortschritt wird nur
**lokal auf deinem Gerät** gespeichert.

**Die App läuft hier:** https://karimhadjalitn-crypto.github.io/Videostudio/

**Tagesplan (eigene App):** https://karimhadjalitn-crypto.github.io/Videostudio/tagesplan/ –
persönlicher Tagesplan bis zum Ramadan in den Reitern **Heute / Woche / Plan**: Tage in
Morgen/Tag/Abend, Dauer je Aufgabe mit Tageslast, Wochenziele mit Zähler, Fristen mit Countdown,
Hifz-Zielbalken, wiederkehrende Aufgaben, Verschieben mit Auslastungsvorschlag, JSON-Backup, offline.
Alles steckt in `tagesplan/index.html`; Ramadan-Datum, Startvorlagen und Fristen stehen oben im Script.

**Als App aufs iPhone/iPad (empfohlen):**
1. Den Link in **Safari** öffnen.
2. Unten auf das **Teilen-Symbol** tippen → **„Zum Home-Bildschirm“** → **„Hinzufügen“**.
3. Läuft danach als App im Vollbild, mit eigenem Icon, Startbildschirm und offline.

Auf Android führt der Weg über das Chrome-Menü (⋮) → „App installieren“. Bietet
der Browser die Installation selbst an, steht unter *Einstellungen → App
installieren* statt der Anleitung ein Knopf.

> Die App erkennt iPhone/iPad und zeigt die Schritte unter
> *Einstellungen → App installieren* an. Safe-Areas (Notch, Home-Indicator)
> sind berücksichtigt.

**Auf dem iPad** nutzt die App die Breite: ab 740 px läuft die Wortliste
zweispaltig, die vier Quizantworten stehen als 2 × 2; in der Übersicht des
Alltagsteils steht links das Tagesprogramm und rechts Suche und Decks, die
Decks drei- bis vierspaltig. Karteikarten und das Formular für neue Wörter
behalten bewusst ihre ruhige Lesespalte. Hoch- und Querformat funktionieren beide.

**Lokal ausprobieren:**
```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```
(Über einen Server öffnen, nicht per Doppelklick – wegen des Service-Workers.)

---

## Funktionen im Überblick

| Bereich | Beschreibung |
|---|---|
| 🃏 **Karteikarten** | **Nomen**: Einzahl und Mehrzahl nebeneinander, je volles Fuṣḥā und Sprechform darunter, dazu männlich/weiblich. **Adjektive**: männliche und weibliche Form. **Verben**: alle vier Formen (Vergangenheit · Präsens · Zukunft · Befehlsform) plus die verlangte Präposition (يَحْتَاجُ **إِلَى**) – oder die Warnung, wenn das Deutsche eine hat und das Arabische nicht (*warten auf*). Umdrehen, selbst einschätzen in vier Stufen (*Nochmal / Schwer / Gut / Leicht*) – unter jedem Knopf steht, wann die Karte wiederkommt. Richtung DE→AR, AR→DE oder gemischt. **Wischen** (rechts = Gut, links = Nochmal, hoch = Leicht, runter = Schwer), **Tastatur** (Leer = umdrehen, 1/2/3/4 = bewerten) und **⭐-Stern** zum Merken. |
| 🎯 **Quiz** | Multiple Choice (DE→AR, AR→DE oder gemischt). Tastatur 1–4. Speist denselben Fortschritt. |
| 💬 **Sätze** | **Baukasten** (Wörter ordnen), **Muster** (Satz-Karten), **Ersetzen** (Lückentext + Variante). |
| ➕ **Neu** | Eigene Wörter **tippen** (mit arabischer Bildschirmtastatur), aus **Datei** (.txt/.csv/.docx) oder per **Bild** (Texterkennung) importieren. |
| 🔍 **Suche** | Globale Suche auf der Startseite über alle Vokabeln (Deutsch oder Arabisch). |
| ⚑ **Fehler melden** | An jeder Karte sitzt eine Fahne: Stimmt etwas nicht, antippen und kurz beschreiben. Die Meldungen sammeln sich in den Einstellungen und lassen sich als Liste kopieren. |
| ⭐ **Favoriten** | Wörter mit dem Stern markieren und gezielt als eigenes Deck üben. |
| ☀️ **Tagesprogramm** | In der Übersicht des Alltagsteils, in drei Größen: **Kurz** (~5 Min), **Normal** (~15) und **Lang** (~30). Fällige Wiederholungen zuerst, neue Wörter je nach Größe. Darunter der Abgleich mit dem Zieltermin („im Plan" / „hinten dran"). (Der Quranteil hat seinen eigenen Tagesplan im Tab „Heute“, siehe oben.) |
| 🎯 **Lernziel** | Frei einstellbar (Standard 100 Wörter). Der Balken in der Übersicht zeigt, wie viele Wörter du schon sicher kannst – antippen zum Ändern. |
| 📊 **Statistik** | Was du kannst, Lernziel, Lernserie, schwierige Wörter, Favoriten, Fortschritt je Deck. |
| ⚙️ **Einstellungen** | Quran-Lernplan (neue Wörter pro Tag, erster Lerntag), Design (automatisch/hell/dunkel), Richtung, Sprechform/Harakat, Sitzungsgröße, Lernziel, Installations­anleitung, Sichern/Laden, getrenntes Zurücksetzen von Quran- und Alltagsfortschritt. |

**Wiederholungssystem:** Karten wandern durch Boxen mit wachsenden Abständen
(6 Std. · 1 · 3 · 7 · 14 · 30 Tage). Die Bewertung steuert das Tempo:

| Knopf | Bedeutung | Effekt |
|---|---|---|
| **Nochmal** | gar nicht gewusst | zurück auf Anfang, kommt gleich in dieser Sitzung wieder |
| **Schwer** | gewusst, aber lange überlegt | bleibt auf dem Niveau, kürzerer Abstand, kommt in dieser Sitzung noch einmal |
| **Gut** | sicher gewusst | zwei Boxen weiter – zählt ab jetzt als **gekonnt** |
| **Leicht** | sofort gewusst | drei Boxen weiter, längster Abstand |

Wörter, die du **noch nicht gut kannst, kommen öfter dran**; Gekonntes seltener.
Für das Lernziel zählen **Gut** und **Leicht** – „Schwer" noch nicht.

---

## Korrekturen an deiner Vokabelliste

Beim Zusammenführen mit dem Lehrbuch habe ich kleine Tippfehler gegen die (autoritative)
Buchform korrigiert. Alles hier steht auch in der App unter **Einstellungen → Korrekturen**.

**Buchstaben-Tippfehler (10):**

| Deutsch | vorher | nachher | Grund |
|---|---|---|---|
| China | اَلصِّنُ | اَلصِّينُ | fehlendes ي |
| Das Auto | اَاسَّيَّارَةُ | اَلسَّيَّارَةُ | اا → ال |
| Der Klassenkamerad | الْزَمِيلُ | الزَّمِيلُ | Sonnenbuchstabe: Schadda |
| Der Löffel | اَلْمِاْعَقَةُ | اَلْمِلْعَقَةُ | verdreht → مِلْعَقة |
| Der Name | اَلْاءِسْمُ | اَلِاسْمُ | überflüssiges ء |
| Ehepartner | زَوْخٌ | زَوْجٌ | خ → ج |
| Flasche | قَارُرَةٌ | قَارُورَةٌ | fehlendes و |
| Stift | قَاَمٌ | قَلَمٌ | fehlendes ل |
| Uhr | سَاعَتٌ | سَاعَةٌ | ت → ة |
| auch | أَيْضاََ | أَيْضًا | Tanwīn korrigiert |

**Nur Vokalzeichen ergänzt (3):**

| Deutsch | vorher | nachher | Grund |
|---|---|---|---|
| Ei | بيْضَةٌ | بَيْضَةٌ | fehlendes َ |
| Finger | إصْبَعٌ | إِصْبَعٌ | fehlendes ِ |
| Vater | أبُ | أَبٌ | Vokalzeichen ergänzt |

> Bewusst **nicht** verändert wurden richtige Formen, die nur nach „Fehler" aussahen –
> z. B. *Arm (nicht das Körperteil)* = فَقِيرٌ (arm/poor), *hungrig* = جَوْعَانُ, *durstig* = عَطْشَانُ.

---

## Projektstruktur

```
index.html              App-Gerüst
manifest.webmanifest    PWA-Manifest
sw.js                   Service Worker (Offline)
css/styles.css          Design (Apple-Stil, hell/dunkel)
js/                     App-Code (store mit Wiederholungssystem, data, path, qplan, ui, views …)
data/
  quran-vocab.js        Quran-Wortschatz nach Häufigkeit (1008 Wörter)
  quran-list.js         eigene Liste (216 Wörter in 10er-Gruppen)
  quran-grammar.js      24 Grammatik-Lektionen mit Übungen
  appdata.js            Datenbündel des Alltagsteils
  *.json                Alltagsdaten als JSON (zum Nachschlagen); quran.json gehört
                        zum früheren Quranteil und wird nicht mehr geladen
assets/fonts/           KFGQPC-Hafs-Schrift
assets/icons/           App-Icons
tools/
  quelle_lernbuch.docx  Quelle
  build_data.py         Wortschatz aus .docx extrahieren
  imperative.py         Befehlsform (Imperativ) aus dem Präsens ableiten
  quran_words.py        früherer Quranteil (nicht mehr in der App)
  quran_texts.py        früherer Quranteil (nicht mehr in der App)
  quran_grammar.py      früherer Quranteil (nicht mehr in der App)
  build_quran.py        -> data/quran.json (früherer Quranteil)
  bundle.py             baut data/appdata.js aus den data/*.json
  noun_forms.py         Plural + Genus je Nomen, Pausalform-Regeln
  adjective_forms.py    weibliche Form der Adjektive
  verb_prepositions.py  Präposition, die ein Verb verlangt
  apply_word_forms.py   obige Tabellen in data/vocab.json eintragen
  finalize_data.py      mit Karims Liste zusammenführen -> data/
  generate_icons.py     Icons erzeugen
```

### Daten neu bauen
```bash
python3 tools/build_data.py      # .docx  -> tools/_raw_book.json
python3 tools/finalize_data.py   # + Karims Liste -> data/*.json + appdata.js
python3 tools/generate_icons.py  # Icons
```
`finalize_data.py` zieht Plural, Genus, weibliche Formen und Präpositionen
automatisch mit ein. Sollen nur diese Tabellen nachgezogen werden, ohne den
ganzen Wortschatz neu zu bauen (das hält die Karten-IDs und damit deinen
Lernfortschritt stabil):
```bash
python3 tools/apply_word_forms.py
```
Beide Wege erzeugen nachweislich dieselben Daten.

**Einzelne Tabellen prüfen:**
```bash
python3 tools/imperative.py        # alle Befehlsformen auflisten
python3 tools/noun_forms.py        # Nomen-Tabelle + Pausalform-Beispiele
python3 tools/adjective_forms.py   # Selbsttest der weiblichen Formen
python3 tools/verb_prepositions.py # Anzahl und Überschneidungen
```

Die Daten des heutigen Quranteils (`data/quran-vocab.js`, `data/quran-list.js`,
`data/quran-grammar.js`) werden nicht von diesen Skripten erzeugt; sie liegen
fertig im Ordner `data/`.

---

## Hinweise
- **Bild-Import (Texterkennung)** lädt die Erkennung beim ersten Mal aus dem Internet; danach bitte
  das Ergebnis prüfen und korrigieren (arabische OCR ist nicht perfekt).
- **Datenschutz:** Es gibt keinen Server – Fortschritt und eigene Wörter bleiben auf deinem Gerät.
  Über *Einstellungen → Fortschritt sichern* kannst du ein Backup als Datei exportieren.
