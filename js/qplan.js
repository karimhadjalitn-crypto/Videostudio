/* ============================================================
   qplan.js – Quran-Wortschatz: Lernplan, Abfrage, Wiederholung

   REIHENFOLGE
   Erst der Häufigkeitswortschatz nach Rang (qv0001 … qv1008: sehr
   häufig, häufig, mittel, selten), danach die eigene Liste in ihrer
   Reihenfolge (ql0001 … ql0216). Doppelte sind gewollt.

   JEDE KARTE FÜR SICH
   Fortschritt gilt nur für genau die eine Karte (Kennung), die gelernt
   wurde – nie für verwandte Formen und nie für das gleiche Wort in der
   anderen Liste. Stand je Karte in q.cards[id]:
     intro     Tag, an dem das Wort eingeführt (als Lernkarte gezeigt) wurde
     ar, de    richtige Antworten je Richtung (ar = Arabisch → Deutsch,
               de = Deutsch → Arabisch)
     first     Tag der ersten richtigen Antwort
     ok.ar/de  Tag der letzten richtigen Antwort je Richtung (Tagesrunde)
     wrong     Zahl der falschen Antworten, wrongDay = Tag der letzten
     due       nächster Tag mit Wiederholungsfragen (solange nicht gekonnt)
     known     Tag, an dem das Wort „gekonnt“ wurde ("" = noch nicht)
     rbox,rdue Stufe und nächster Tag der freiwilligen Wiederholung

   GEKONNT
   3 richtige Antworten insgesamt, mindestens 1 je Richtung, und die
   Antwort, mit der die Regel erfüllt wird, kommt an einem späteren Tag als
   die erste richtige Antwort – und nicht an einem Tag, an dem das Wort
   falsch beantwortet wurde.

   FALSCH
   Zähler dieser Richtung −1 (nicht unter 0), die Frage kommt in derselben
   Runde nach ein paar Karten wieder. Ein schon gekonntes Wort verliert
   „gekonnt“ und kommt ab morgen wieder in die Tagesrunde.

   TAGESRUNDE (Pflicht)
   - die N neuen Wörter des Tages (N = „Neue Wörter pro Tag“, Standard 5):
     erst als Lernkarte, dann je eine Frage in beide Richtungen
   - Wiederholungsfragen: Wörter in Arbeit (eingeführt, nicht gekonnt),
     die heute dran sind, je beide Richtungen, höchstens 30 Fragen am Tag
     (Rest bleibt für morgen). Ein Wort in Arbeit ist jeden Tag dran, bis es
     gekonnt ist.
   Ein verpasster Tag stapelt sich nicht: liegengebliebene neue Wörter sind
   am nächsten Tag die ersten der N.

   VORARBEITEN
   Jederzeit beliebig viele weitere neue Wörter (die nächsten noch nicht
   eingeführten nach dem heutigen Plan). Der Plan von morgen geht danach
   weiter, wieder mit N neuen Wörtern.

   WIEDERHOLEN (freiwillig)
   Nur gekonnte Wörter, in wachsenden Abständen (3, 7, 14, 30, 60, 120 Tage).
   ============================================================ */
window.AR = window.AR || {};
(function (AR) {
  "use strict";

  var V = (window.QVOCAB && window.QVOCAB.words) || [];
  var L = (window.QLIST && window.QLIST.words) || [];
  var SEQ = V.concat(L);
  var byIdMap = {}, SEQ_POS = {};
  SEQ.forEach(function (w, i) { byIdMap[w.id] = w; SEQ_POS[w.id] = i; });

  var DIRS = ["ar", "de"];
  var DIR_LABEL = { ar: "Arabisch → Deutsch", de: "Deutsch → Arabisch" };
  var REP_CAP = 30;                          // Wiederholungsfragen pro Tag
  var REVIEW_DAYS = [3, 7, 14, 30, 60, 120]; // Abstände für gekonnte Wörter
  var KNOWN_TOTAL = 3;

  /* Vier Häufigkeitsstufen nach Vorkommen im Quran */
  var CATS = [
    { id: 1, name: "Sehr häufig", range: "100× und öfter", min: 100, max: Infinity },
    { id: 2, name: "Häufig",      range: "30–99×",         min: 30,  max: 99 },
    { id: 3, name: "Mittel",      range: "10–29×",         min: 10,  max: 29 },
    { id: 4, name: "Selten",      range: "unter 10×",      min: 0,   max: 9 }
  ];
  function catOf(w) {
    if (w.list) return w.cat || 4;   // Listenwörter: Stufe steht in den Daten
    for (var i = 0; i < CATS.length; i++) {
      if (w.count >= CATS[i].min && w.count <= CATS[i].max) return CATS[i].id;
    }
    return 4;
  }
  function catName(w) { return CATS[catOf(w) - 1].name; }

  function words() { return V; }
  function listWords() { return L; }
  function allWords() { return SEQ; }
  function byId(id) { return byIdMap[id] || null; }
  function inCat(id) { return V.filter(function (w) { return catOf(w) === id; }); }
  function seqPos(id) { return SEQ_POS[id]; }

  /* ---------- Datum ---------- */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function addDays(key, n) {
    var p = key.split("-");
    return dayKey(new Date(+p[0], +p[1] - 1, +p[2] + n, 12));
  }
  function startKey() { return AR.store.get("qStart") || dayKey(); }
  function started() { return dayKey() >= startKey(); }
  function startLabel() {
    var p = startKey().split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var heute = new Date(); heute.setHours(0, 0, 0, 0);
    var diff = Math.round((d - heute) / 864e5);
    if (diff === 1) return "morgen";
    return d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  }

  function dailyNew() {
    var n = parseInt(AR.store.get("dailyNew"), 10);
    return isFinite(n) && n > 0 ? Math.min(n, 50) : 5;
  }

  /* ---------- Stand je Karte ---------- */
  function Q() { return AR.store.q(); }
  function card(id) { return Q().cards[id] || null; }
  function makeCard(id) {
    var cs = Q().cards, c = cs[id];
    if (!c) {
      c = cs[id] = { intro: "", ar: 0, de: 0, first: "", ok: { ar: "", de: "" },
        wrong: 0, wrongDay: "", due: "", known: "", rbox: 0, rdue: "", last: 0 };
    }
    if (!c.ok || typeof c.ok !== "object") c.ok = { ar: "", de: "" };
    return c;
  }
  function isIntroduced(id) { var c = card(id); return !!(c && c.intro); }
  function isKnown(id) { var c = card(id); return !!(c && c.known); }
  /* "known" (gekonnt) | "learning" (in Arbeit) | "new" (noch neu) */
  function status(id) {
    var c = card(id);
    if (c && c.known) return "known";
    if (c && c.intro) return "learning";
    return "new";
  }
  function counts(list) {
    var r = { known: 0, learning: 0, neu: 0, total: 0 };
    (list || SEQ).forEach(function (w) {
      var s = status(w.id);
      r.total++;
      if (s === "known") r.known++; else if (s === "learning") r.learning++; else r.neu++;
    });
    return r;
  }
  /* Fragen dieser Karte, die heute in der Tagesrunde noch offen sind */
  function openDirs(id, key) {
    var c = card(id);
    key = key || dayKey();
    return DIRS.filter(function (d) { return !(c && c.ok && c.ok[d] === key); });
  }

  /* Ein neues Wort wurde als Lernkarte gezeigt */
  function introduce(id, ahead) {
    var t = dayKey(), c = makeCard(id);
    if (!c.intro) {
      c.intro = t; c.due = t;
      if (ahead) {
        var a = Q().ahead;
        if (!Array.isArray(a[t])) a[t] = [];
        if (a[t].indexOf(id) < 0) a[t].push(id);
      }
    }
    AR.store.save();
  }

  function checkKnown(c, t) {
    if (c.known) return false;
    if (c.ar >= 1 && c.de >= 1 && c.ar + c.de >= KNOWN_TOTAL &&
        c.first && t > c.first && c.wrongDay !== t) {
      c.known = t; c.rbox = 0; c.rdue = addDays(t, REVIEW_DAYS[0]);
      return true;
    }
    return false;
  }

  /* Antwort auf eine Frage. mode: "learn" (Tagesrunde/Vorarbeiten) oder
     "review" (freiwillige Wiederholung). Gibt zurück, ob das Wort dadurch
     gekonnt wurde oder „gekonnt“ verloren hat. */
  function answer(id, dir, correct, mode) {
    var t = dayKey(), c = makeCard(id), res = { becameKnown: false, lostKnown: false };
    if (!c.intro) { c.intro = t; c.due = t; }
    c.last = Date.now();
    if (correct) {
      c[dir] = (c[dir] || 0) + 1;
      if (!c.first) c.first = t;
      if (mode !== "review") c.ok[dir] = t;
      if (c.known) {
        // Freiwillige Wiederholung eines fälligen Wortes: nächste Stufe
        if (mode === "review" && c.rdue && c.rdue <= t) {
          c.rbox = Math.min((c.rbox || 0) + 1, REVIEW_DAYS.length - 1);
          c.rdue = addDays(t, REVIEW_DAYS[c.rbox]);
        }
      } else {
        res.becameKnown = checkKnown(c, t);
        // Beide Richtungen heute erledigt: nächste Fragen morgen
        if (!c.known && c.ok.ar === t && c.ok.de === t) c.due = addDays(t, 1);
      }
    } else {
      c[dir] = Math.max(0, (c[dir] || 0) - 1);
      c.wrong = (c.wrong || 0) + 1;
      c.wrongDay = t;
      if (c.known) {
        c.known = ""; c.rbox = 0; c.rdue = "";
        c.due = addDays(t, 1);
        res.lostKnown = true;
      }
    }
    AR.store.save();
    return res;
  }

  /* ---------- Plan des Tages ----------
     Die neuen Wörter werden einmal am Tag festgelegt (q.plan[Tag]). Ändert
     sich die Zahl in den Einstellungen, wird aufgefüllt bzw. am Ende
     gekürzt (schon eingeführte Wörter bleiben drin). */
  function planIds() {
    if (!started()) return [];
    var q = Q(), key = dayKey(), n = dailyNew();
    var list = (Array.isArray(q.plan[key]) ? q.plan[key] : []).filter(function (id) { return byIdMap[id]; });
    var changed = !Array.isArray(q.plan[key]);
    if (list.length < n) {
      var have = {};
      list.forEach(function (id) { have[id] = true; });
      for (var i = 0; i < SEQ.length && list.length < n; i++) {
        var id = SEQ[i].id;
        if (!have[id] && !isIntroduced(id)) { list.push(id); have[id] = true; changed = true; }
      }
    } else if (list.length > n) {
      for (var j = list.length - 1; j >= 0 && list.length > n; j--) {
        if (!isIntroduced(list[j])) { list.splice(j, 1); changed = true; }
      }
    }
    if (changed) { q.plan[key] = list; AR.store.save(); }
    return list;
  }

  /* Wiederholungswörter des Tages: einmal am Tag festgelegt, höchstens
     REP_CAP Fragen (2 je Wort). Wer am längsten wartet, kommt zuerst. */
  function repIds() {
    if (!started()) return [];
    var q = Q(), key = dayKey();
    if (Array.isArray(q.rep[key])) return q.rep[key].filter(function (id) { return byIdMap[id]; });
    var cand = SEQ.filter(function (w) {
      var c = card(w.id);
      return c && c.intro && c.intro < key && !c.known && (!c.due || c.due <= key);
    }).sort(function (a, b) {
      var da = card(a.id).due || "", db = card(b.id).due || "";
      return da < db ? -1 : da > db ? 1 : SEQ_POS[a.id] - SEQ_POS[b.id];
    });
    var out = [], qs = 0;
    for (var i = 0; i < cand.length && qs + DIRS.length <= REP_CAP; i++) {
      out.push(cand[i].id); qs += DIRS.length;
    }
    q.rep[key] = out;
    AR.store.save();
    return out;
  }
  /* Wie viele Wörter in Arbeit warten über die heutige Grenze hinaus? */
  function repWaiting() {
    var key = dayKey(), inRep = {};
    repIds().forEach(function (id) { inRep[id] = true; });
    return SEQ.filter(function (w) {
      var c = card(w.id);
      return c && c.intro && c.intro < key && !c.known && (!c.due || c.due <= key) && !inRep[w.id];
    }).length;
  }

  function aheadIds() {
    var a = Q().ahead[dayKey()];
    return Array.isArray(a) ? a.filter(function (id) { return byIdMap[id]; }) : [];
  }

  /* Die nächsten k noch nicht eingeführten Wörter nach dem heutigen Plan */
  function nextNew(k) {
    var plan = {}, out = [];
    planIds().forEach(function (id) { plan[id] = true; });
    for (var i = 0; i < SEQ.length && out.length < k; i++) {
      var id = SEQ[i].id;
      if (!plan[id] && !isIntroduced(id)) out.push(id);
    }
    return out.map(byId);
  }

  /* Überblick über heute */
  function today() {
    var key = dayKey(), plan = planIds(), rep = repIds(), ahead = aheadIds();
    function open(id) { return openDirs(id, key).length; }
    var newDone = plan.filter(function (id) { return isIntroduced(id) && !open(id); }).length;
    var repTotal = rep.length * DIRS.length, repOpen = 0;
    rep.forEach(function (id) { repOpen += open(id); });
    var aheadOpen = ahead.filter(function (id) { return open(id) > 0; });
    // Schritte der Pflichtrunde: je neues Wort Lernkarte + 2 Fragen, je
    // Wiederholungswort 2 Fragen
    var steps = plan.length * (1 + DIRS.length) + repTotal, stepsDone = repTotal - repOpen;
    plan.forEach(function (id) {
      if (isIntroduced(id)) stepsDone += 1 + DIRS.length - open(id);
    });
    var complete = steps > 0 && stepsDone === steps;
    if (complete && !Q().fin[key]) { Q().fin[key] = true; AR.store.save(); }
    return {
      started: started(),
      plan: plan, words: plan.map(byId),
      newDone: newDone, newTotal: plan.length,
      rep: rep, repTotal: repTotal, repDone: repTotal - repOpen, repWaiting: repWaiting(),
      ahead: ahead, aheadOpen: aheadOpen,
      steps: steps, stepsDone: stepsDone,
      complete: complete,
      open: !complete && steps > 0 || aheadOpen.length > 0
    };
  }

  /* ---------- Fragen für eine Runde ----------
     Element: { w, kind: "study" | "q", dir: "ar" | "de" }
     Erst alle Fragen Arabisch → Deutsch, dann Deutsch → Arabisch, damit
     die beiden Fragen zu einem Wort nicht direkt hintereinander kommen. */
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function questions(ids, key) {
    var out = [];
    DIRS.forEach(function (d) {
      var pass = shuffle(ids.filter(function (id) { return openDirs(id, key).indexOf(d) >= 0; }));
      // nicht dasselbe Wort direkt an der Grenze zweier Durchgänge
      if (out.length && pass.length > 1 && pass[0] === out[out.length - 1].w.id) {
        var t = pass[0]; pass[0] = pass[1]; pass[1] = t;
      }
      pass.forEach(function (id) { out.push({ w: byId(id), kind: "q", dir: d }); });
    });
    return out;
  }
  function newWordItems(ids, key) {
    var items = [];
    ids.forEach(function (id) { if (!isIntroduced(id)) items.push({ w: byId(id), kind: "study" }); });
    return items.concat(questions(ids, key));
  }
  /* Pflichtrunde: erst die Wiederholungsfragen, dann die neuen Wörter,
     zuletzt noch offene Fragen zu heute vorgearbeiteten Wörtern */
  function sessionItems() {
    var key = dayKey(), t = today();
    return questions(t.rep, key)
      .concat(newWordItems(t.plan, key))
      .concat(questions(t.aheadOpen, key));
  }
  function aheadItems(k) {
    var key = dayKey();
    return newWordItems(nextNew(k).map(function (w) { return w.id; }), key);
  }

  /* ---------- Freiwillige Wiederholung (gekonnte Wörter) ---------- */
  function knownWords() { return SEQ.filter(function (w) { return isKnown(w.id); }); }
  function dueKnown() {
    var key = dayKey();
    return knownWords().filter(function (w) {
      var c = card(w.id);
      return !c.rdue || c.rdue <= key;
    }).sort(function (a, b) {
      var ra = card(a.id).rdue || "", rb = card(b.id).rdue || "";
      return ra < rb ? -1 : ra > rb ? 1 : SEQ_POS[a.id] - SEQ_POS[b.id];
    });
  }
  /* Je Wort eine Frage: die Richtung mit weniger richtigen Antworten */
  function reviewItems(list) {
    return list.map(function (w) {
      var c = card(w.id) || { ar: 0, de: 0 };
      var dir = c.ar === c.de ? DIRS[Math.floor(Math.random() * 2)] : (c.ar < c.de ? "ar" : "de");
      return { w: w, kind: "q", dir: dir };
    });
  }
  /* Heutige Wörter nochmal üben – zählt nicht */
  function practiceItems() {
    var key = dayKey();
    var ids = planIds().concat(aheadIds()).filter(function (id) {
      var c = card(id); return c && c.intro === key;
    });
    return shuffle(ids).map(function (id) {
      return { w: byId(id), kind: "q", dir: DIRS[Math.floor(Math.random() * 2)] };
    });
  }

  /* Tage in Folge, an denen die Tagesrunde (neue Wörter + Wiederholungs-
     fragen) am selben Tag fertig wurde */
  function streak() {
    var fin = Q().fin, d = new Date(), n = 0;
    if (!fin[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (fin[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* Verbformen einer Karte: Vergangenheit und Gegenwart werden abgefragt,
     der Masdar ist nur zur Info */
  function verbForms(w) {
    if (!w || w.type !== "verb") return null;
    // Fehlt eine Form (z. B. لَيۡسَ ohne Gegenwart, يَذَرُ ohne Vergangenheit),
    // bleibt sie leer und wird als „nicht gebräuchlich“ gezeigt
    var past = w.past || "", present = w.present || "";
    if (!past && !present) past = w.ar;
    return { past: past, present: present, masdar: w.masdar || "" };
  }

  AR.qplan = {
    CATS: CATS, DIRS: DIRS, DIR_LABEL: DIR_LABEL, REP_CAP: REP_CAP,
    catOf: catOf, catName: catName, words: words, listWords: listWords,
    allWords: allWords, byId: byId, inCat: inCat, seqPos: seqPos,
    dayKey: dayKey, addDays: addDays, started: started, startLabel: startLabel,
    dailyNew: dailyNew, card: card, status: status, isKnown: isKnown,
    isIntroduced: isIntroduced, counts: counts, openDirs: openDirs,
    introduce: introduce, answer: answer,
    planIds: planIds, repIds: repIds, aheadIds: aheadIds, nextNew: nextNew, today: today,
    sessionItems: sessionItems, aheadItems: aheadItems,
    knownWords: knownWords, dueKnown: dueKnown, reviewItems: reviewItems,
    practiceItems: practiceItems, streak: streak, verbForms: verbForms
  };
})(window.AR);
