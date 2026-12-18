/* ============================================================
   store.js – Zustand, Einstellungen, Speicherung, Spaced Repetition
   ============================================================ */
window.AR = window.AR || {};
(function (AR) {
  "use strict";

  var KEY = "arabisch_lernen_v1";

  var DEFAULT_SETTINGS = {
    theme: "system",       // system | light | dark
    direction: "mix",      // de2ar | ar2de | mix
    showSpoken: true,      // Sprechform anzeigen
    showHarakat: true,     // Vokalzeichen anzeigen
    dailyNew: 5,           // Quran: neue Wörter pro Tag
    qStart: "",            // Quran: erster Lerntag (leer = ab heute)
    sessionSize: 20,
    goal: 100,             // Lernziel: so viele Wörter sollen „gekonnt" werden
    pace: "normal",        // Tagesgröße: kurz | normal | viel
    pathStart: ""          // erster Tag mit Pfad (für den Soll-Ist-Abgleich)
  };

  var state = {
    version: 1,
    srs: {},          // cardId -> {box,due,seen,correct,wrong,last}
    userCards: [],    // selbst hinzugefügte Vokabeln
    favorites: {},    // cardId -> true (markierte Wörter)
    issues: [],       // gemeldete Fehler: {card,de,fusha,text,ts}
    settings: Object.assign({}, DEFAULT_SETTINGS),
    stats: { studyDates: {}, totalReviews: 0 },
    /* Quran-Wortschatz: eigener Fortschritt, getrennt vom Alltagsteil */
    q: freshQ()
  };
  /* Quran-Teil (Aufbau siehe qplan.js):
     q.cards[id]  Stand je Karte – jede Kennung für sich, keine Verknüpfung
                  zwischen eigener Liste und Häufigkeitsteil
     q.plan[Tag]  die neuen Wörter des Tagesplans
     q.rep[Tag]   die Wiederholungswörter des Tages (fest für den Tag)
     q.ahead[Tag] an diesem Tag vorgearbeitete Wörter
     q.fin[Tag]   Tagesrunde an diesem Tag fertig (für „Tage in Folge“)
     q.grammar    Grammatik-Lektionen
     q.resetV9    Neustart der Lernlogik (Version 9) ist erledigt */
  function freshQ() { return { cards: {}, plan: {}, rep: {}, ahead: {}, fin: {}, grammar: {} }; }

  function todayStr() {
    var now = new Date(), p = function (n) { return n < 10 ? "0" + n : "" + n; };
    return now.getFullYear() + "-" + p(now.getMonth() + 1) + "-" + p(now.getDate());
  }

  /* ---------- Neustart der Quran-Wörter (einmalig, Version 9) ----------
     Neue Lernlogik: jede Karte für sich, beide Richtungen, 3× richtig.
     Der alte Stand passt dazu nicht und wird auf Wunsch auf null gesetzt.
     Vorher wird der komplette gespeicherte Stand unverändert unter
     BACKUP_KEY abgelegt, damit physisch nichts verloren geht. Klappt die
     Sicherung nicht, wird in diesem Lauf nichts gelöscht (nächster Start
     versucht es wieder). Grammatik, Alltagsteil und Darstellung bleiben. */
  var BACKUP_KEY = "arabisch_lernen_v1_backup_v8";
  function resetV9(raw) {
    try {
      if (localStorage.getItem(BACKUP_KEY) == null) localStorage.setItem(BACKUP_KEY, raw);
      if (localStorage.getItem(BACKUP_KEY) == null) throw new Error("Sicherung fehlt");
    } catch (e) {
      console.warn("Sicherung des alten Stands fehlgeschlagen – Neustart verschoben:", e);
      return false;
    }
    var old = state.q || {}, nq = freshQ();
    if (old.grammar && typeof old.grammar === "object") nq.grammar = old.grammar;
    // Schon im neuen Format Gelerntes (falls ein früherer Versuch an der
    // Sicherung scheiterte) bleibt stehen; der alte Stand hatte diese Felder nicht.
    ["cards", "plan", "rep", "ahead", "fin"].forEach(function (k) {
      if (old[k] && typeof old[k] === "object" && !Array.isArray(old[k])) nq[k] = old[k];
    });
    state.q = nq;
    for (var id in state.srs) if (isQuranId(id)) delete state.srs[id];
    state.settings.dailyNew = 5;
    state.settings.qStart = todayStr();
    state.q.resetV9 = true;
    saveNow();
    return true;
  }
  /* Fehlende Teile ergänzen (ältere oder unvollständige Stände) */
  function normQ(q) {
    var f = freshQ();
    q = (q && typeof q === "object") ? q : {};
    Object.keys(f).forEach(function (k) {
      if (!q[k] || typeof q[k] !== "object" || Array.isArray(q[k])) q[k] = f[k];
    });
    return q;
  }

  /* ---------- Laden / Speichern ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var d = JSON.parse(raw);
        state.srs = d.srs || {};
        state.userCards = d.userCards || [];
        state.favorites = d.favorites || {};
        state.issues = d.issues || [];
        state.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
        state.stats = Object.assign({ studyDates: {}, totalReviews: 0 }, d.stats || {});
        state.q = d.q && typeof d.q === "object" ? d.q : {};
        if (!state.q.resetV9) resetV9(raw);
        state.q = normQ(state.q);
      } else {
        // Neuinstallation: gleich mit der neuen Lernlogik, Start heute
        state.q = freshQ();
        state.q.resetV9 = true;
        state.settings.qStart = todayStr();
        save();
      }
      // Stimme gibt es nicht mehr – alte Einstellungen nicht mitschleppen
      delete state.settings.audio; delete state.settings.voiceURI;
    } catch (e) { console.warn("Konnte Fortschritt nicht laden:", e); state.q = normQ(state.q); }
    // Altlasten aus der Zeit, als jede angesehene Liste leere Eintraege anlegte
    if (compact()) save();
    flushOnHide();
  }

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      try { localStorage.setItem(KEY, JSON.stringify(state)); }
      catch (e) { console.warn("Speichern fehlgeschlagen:", e); }
    }, 120);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* Beim Verlassen sofort wegschreiben. Gespeichert wird sonst mit 120 ms
     Verzögerung – wer die App direkt nach einer Bewertung wegwischt oder
     umschaltet, hätte sie verloren. iOS friert eine App beim Wegschalten
     ohne Vorwarnung ein, deshalb pagehide und visibilitychange statt
     beforeunload (das dort unzuverlässig ist). */
  function flushOnHide() {
    if (typeof window === "undefined") return;
    window.addEventListener("pagehide", function () { if (saveTimer) saveNow(); });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden" && saveTimer) saveNow();
    });
  }

  /* ---------- Einstellungen ---------- */
  function get(k) { return state.settings[k]; }
  function set(k, v) { state.settings[k] = v; save(); if (k === "theme") applyTheme(); }

  function applyTheme() {
    var t = state.settings.theme;
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var dark = t === "dark" || (t === "system" &&
        window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      meta.setAttribute("content", dark ? "#000000" : "#f2f2f7");
    }
  }

  /* ---------- Statistik / Streak ---------- */
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function markStudied() {
    state.stats.studyDates[todayKey()] = (state.stats.studyDates[todayKey()] || 0) + 1;
    state.stats.totalReviews++;
    save();
  }
  function streak() {
    var n = 0, d = new Date();
    // Wenn heute noch nichts gelernt wurde, zählt ab gestern.
    if (!state.stats.studyDates[todayKey(d)]) d.setDate(d.getDate() - 1);
    while (state.stats.studyDates[todayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ---------- SRS ---------- */
  // Intervalle je Box in Millisekunden (angelehnt an 1/3/7/14 Tage im Lernbuch)
  var HOUR = 3600e3, DAY = 24 * HOUR;
  var INTERVAL = { 1: 6 * HOUR, 2: 1 * DAY, 3: 3 * DAY, 4: 7 * DAY, 5: 14 * DAY, 6: 30 * DAY };
  var MAX_BOX = 6;
  var KNOWN_BOX = 2;   // ab hier gilt ein Wort als „gekonnt" (= 1× „Gut" oder „Leicht")
  var HARD_FACTOR = 0.6;

  var FRISCH = { box: 0, due: 0, seen: 0, correct: 0, wrong: 0, hard: 0, last: 0 };

  /* Legt einen Eintrag an. Nur aufrufen, wenn danach wirklich etwas
     gespeichert wird – sonst peek() benutzen. */
  function cardState(id) {
    var s = state.srs[id];
    if (!s) { s = Object.assign({}, FRISCH); state.srs[id] = s; }
    if (s.hard == null) s.hard = 0;
    return s;
  }
  /* Nur lesen, ohne anzulegen – gibt null zurück, wenn es die Karte noch
     nicht gibt. Wichtig: Die Liste der schwierigen Wörter geht über ALLE
     Karten. Mit cardState() legte sie dabei für jede einzelne einen leeren
     Eintrag an – über tausend Stück, die dann in jedem Speichervorgang und
     in jeder Sicherungsdatei mitgeschleppt wurden. */
  function peek(id) {
    return state.srs[id] || null;
  }
  /* Leere Einträge wegräumen (aus der Zeit, als sie noch angelegt wurden) */
  function compact() {
    var weg = 0;
    for (var id in state.srs) {
      var s = state.srs[id];
      if (s && !s.seen && !s.box && !s.wrong && !s.correct) { delete state.srs[id]; weg++; }
    }
    return weg;
  }
  // Ist die Karte "gekonnt"? („Gut" und „Leicht" zählen, „Schwer" noch nicht)
  function status(id) {
    var s = state.srs[id];
    if (!s || s.seen === 0) return "new";
    if (s.box >= KNOWN_BOX) return "known";
    return "learning";
  }

  // Nächste Box für eine Bewertung – ohne etwas zu speichern
  function nextBox(box, g) {
    box = box || 0;
    if (g === "again") return 0;
    if (g === "hard") return Math.max(1, box);           // hält das Niveau, steigt nicht
    return Math.min(MAX_BOX, box + (g === "easy" ? 3 : 2));
  }
  function delayFor(box, g) {
    var ms = INTERVAL[box] || DAY;
    return g === "hard" ? Math.round(ms * HARD_FACTOR) : ms;
  }

  // grade: "again" | "hard" | "good" | "easy"
  function grade(id, g) {
    var s = cardState(id), now = Date.now();
    s.seen++; s.last = now;
    if (g === "again") {
      s.wrong++; s.box = 0; s.due = now; // gleich nochmal in dieser Sitzung
    } else {
      s.correct++;
      if (g === "hard") s.hard++;
      s.box = nextBox(s.box, g);
      s.due = now + delayFor(s.box, g);
    }
    // Lerntage und Wiederholungszahl gehören zum Alltagsteil (Serie,
    // „heute gelernt“, Statistik) – der Quranteil zählt eigenständig.
    if (!isQuranId(id)) markStudied();
    save();
    return s;
  }

  /* Vorschau „wann kommt die Karte wieder?" – für die Knopf-Beschriftung */
  function previewInterval(id, g) {
    if (g === "again") return "gleich wieder";
    var s = state.srs[id];
    var box = nextBox(s ? s.box : 0, g);
    return humanDelay(delayFor(box, g));
  }
  function humanDelay(ms) {
    var h = ms / HOUR;
    if (h < 22) return "in " + Math.max(1, Math.round(h)) + " Std.";
    var d = Math.round(ms / DAY);
    if (d < 7) return "in " + d + (d === 1 ? " Tag" : " Tagen");
    if (d < 28) { var w = Math.round(d / 7); return "in " + w + (w === 1 ? " Woche" : " Wochen"); }
    var m = Math.round(d / 30);
    return "in " + m + (m === 1 ? " Monat" : " Monaten");
  }

  /* Reihenfolge für eine Lernsitzung: fällige & schwache zuerst,
     dann neue – Schwache kommen dadurch öfter dran. */
  function buildQueue(cards, size) {
    var now = Date.now();
    size = size || state.settings.sessionSize || 20;
    var seen = [], fresh = [];
    cards.forEach(function (c) {
      var s = state.srs[c.id];
      if (!s || s.seen === 0) fresh.push(c);
      else seen.push({ c: c, s: s });
    });
    // Schwäche-Score: niedrige Box + viele Fehler + überfällig => zuerst
    seen.sort(function (a, b) {
      var wa = weakness(a.s, now), wb = weakness(b.s, now);
      return wb - wa;
    });
    var due = seen.filter(function (x) { return x.s.due <= now; }).map(function (x) { return x.c; });
    var future = seen.filter(function (x) { return x.s.due > now; }).map(function (x) { return x.c; });

    var queue = due.slice();
    // Neue Karten auffüllen
    var room = Math.max(size - queue.length, 0);
    var newCount = Math.min(fresh.length, room > 0 ? room : Math.max(6, Math.floor(size / 2)));
    queue = queue.concat(fresh.slice(0, newCount));
    // Falls noch Platz: künftig fällige (Vorlernen), schwächste zuerst
    if (queue.length < size) queue = queue.concat(future.slice(0, size - queue.length));
    return queue.slice(0, Math.max(size, queue.length ? queue.length : 0));
  }

  function weakness(s, now) {
    var overdue = Math.max(0, (now - s.due)) / DAY;
    return (MAX_BOX - s.box) * 3 + s.wrong * 2 + (s.hard || 0) * 1.2
      - s.correct * 0.5 + Math.min(overdue, 10);
  }

  /* Anzahl fälliger Karten in einer Kartenmenge */
  function dueCount(cards) {
    var now = Date.now(), n = 0;
    cards.forEach(function (c) {
      var s = state.srs[c.id];
      if (!s || s.seen === 0 || s.due <= now) n++;
    });
    return n;
  }

  function counts(cards) {
    var r = { total: cards.length, neu: 0, lernen: 0, gekonnt: 0 };
    cards.forEach(function (c) {
      var st = status(c.id);
      if (st === "known") r.gekonnt++;
      else if (st === "learning") r.lernen++;
      else r.neu++;
    });
    return r;
  }

  /* ---------- Lernziel ---------- */
  function goal() {
    var g = parseInt(state.settings.goal, 10);
    return (isFinite(g) && g > 0) ? g : DEFAULT_SETTINGS.goal;
  }
  function setGoal(n) {
    n = parseInt(n, 10);
    if (!isFinite(n) || n < 1) return goal();
    state.settings.goal = Math.min(9999, n);
    save();
    return state.settings.goal;
  }
  /* Fortschritt zum Ziel über den gesamten Wortschatz */
  function goalProgress(cards) {
    var g = goal(), known = 0;
    cards.forEach(function (c) { if (status(c.id) === "known") known++; });
    return { known: known, goal: g, pct: g ? Math.min(100, Math.round(known / g * 100)) : 0,
      reached: known >= g, left: Math.max(0, g - known) };
  }

  /* ---------- Benutzerkarten ---------- */
  function addUserCard(card) {
    // eindeutige ID
    var id = "u" + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    card.id = id; card.karim = true; card.source = "user";
    if (!card.category) card.category = "Meine Wörter";
    if (!card.type) card.type = "user";
    state.userCards.push(card);
    save();
    return card;
  }
  function deleteUserCard(id) {
    state.userCards = state.userCards.filter(function (c) { return c.id !== id; });
    delete state.srs[id];
    save();
  }

  /* ---------- Gemeldete Fehler ----------
     Die Vokabeln sind aus Sprachwissen erzeugt, nicht aus einem geprüften
     Wörterbuch. Auffälliges soll direkt an der Karte markierbar sein. */
  function reportIssue(card, text) {
    state.issues.push({
      card: card.id, de: card.de, fusha: card.fusha,
      text: (text || "").trim(), ts: Date.now()
    });
    save();
  }
  function issues() { return state.issues; }
  function deleteIssue(i) { state.issues.splice(i, 1); save(); }
  function clearIssues() { state.issues = []; save(); }
  function issuesAsText() {
    return state.issues.map(function (x) {
      var d = new Date(x.ts);
      return "- " + x.de + " (" + x.fusha + ", " + x.card + "): " +
        (x.text || "ohne Beschreibung") +
        "  [" + d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear() + "]";
    }).join("\n");
  }

  /* ---------- Favoriten ---------- */
  function toggleFav(id) {
    if (state.favorites[id]) delete state.favorites[id];
    else state.favorites[id] = true;
    save();
    return !!state.favorites[id];
  }
  function isFav(id) { return !!state.favorites[id]; }
  function favCount() { return Object.keys(state.favorites).length; }

  // Quran-Karten: qv… (Häufigkeitswortschatz), ql… (eigene Liste)
  function isQuranId(id) { return id.indexOf("qv") === 0 || id.indexOf("ql") === 0; }

  /* Setzt nur den Alltagsteil zurück – der Quran-Fortschritt hat einen
     eigenen Knopf, damit man nicht aus Versehen beides verliert. */
  function resetProgress() {
    for (var id in state.srs) if (!isQuranId(id)) delete state.srs[id];
    state.stats = { studyDates: {}, totalReviews: 0 };
    saveNow();
  }
  /* Quran-Fortschritt zurücksetzen: alle Wörter und die Grammatik. Der
     Plan beginnt danach wieder vorne (heute). */
  function resetQuran() {
    for (var id in state.srs) if (isQuranId(id)) delete state.srs[id];
    state.q = freshQ();
    state.q.resetV9 = true;
    saveNow();
  }
  function exportData() {
    return JSON.stringify({ srs: state.srs, userCards: state.userCards,
      favorites: state.favorites, settings: state.settings, stats: state.stats,
      issues: state.issues, q: state.q }, null, 2);
  }
  /* Sicherungsdatei laden. Eine Datei im neuen Format (q.resetV9) ersetzt
     den Quran-Stand ganz. Eine Datei aus der Zeit davor passt nicht zur
     neuen Lernlogik: Von ihrem Quran-Teil wird nur die Grammatik
     übernommen; der Wörter-Fortschritt auf diesem Gerät, „Neue Wörter pro
     Tag“ und der erste Lerntag bleiben, wie sie sind. Der einmalige
     Neustart läuft beim Laden einer Datei nie. */
  function importData(json) {
    var d = JSON.parse(json);
    if (!d || typeof d !== "object") throw new Error("Keine Sicherungsdatei");
    var newFormat = !!(d.q && d.q.resetV9);
    var keep = { dailyNew: state.settings.dailyNew, qStart: state.settings.qStart };
    if (d.srs) {
      var srs = {};
      // Quran-Einträge im Wiederholungssystem gibt es nicht mehr
      for (var id in d.srs) if (!isQuranId(id)) srs[id] = d.srs[id];
      state.srs = srs;
    }
    if (d.userCards) state.userCards = d.userCards;
    if (d.favorites) state.favorites = d.favorites;
    if (d.settings) {
      state.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings);
      if (!newFormat) { state.settings.dailyNew = keep.dailyNew; state.settings.qStart = keep.qStart; }
    }
    if (d.stats) state.stats = d.stats;
    if (d.issues) state.issues = d.issues;
    if (newFormat) state.q = normQ(d.q);
    else if (d.q && d.q.grammar && typeof d.q.grammar === "object") state.q.grammar = d.q.grammar;
    state.q.resetV9 = true;
    saveNow();
    applyTheme();   // ein importiertes Design sofort zeigen, nicht erst nach Neustart
  }

  AR.store = {
    load: load, save: save, saveNow: saveNow,
    get: get, set: set, settings: function () { return state.settings; },
    applyTheme: applyTheme,
    markStudied: markStudied, streak: streak,
    cardState: cardState, status: status, grade: grade,
    previewInterval: previewInterval,
    goal: goal, setGoal: setGoal, goalProgress: goalProgress,
    buildQueue: buildQueue, dueCount: dueCount, counts: counts,
    userCards: function () { return state.userCards; },
    addUserCard: addUserCard, deleteUserCard: deleteUserCard,
    toggleFav: toggleFav, isFav: isFav, favCount: favCount,
    reportIssue: reportIssue, issues: issues, deleteIssue: deleteIssue,
    clearIssues: clearIssues, issuesAsText: issuesAsText,
    stats: function () { return state.stats; },
    resetProgress: resetProgress, resetQuran: resetQuran,
    exportData: exportData, importData: importData,
    q: function () { return state.q; },
    peek: peek, compact: compact, isQuranId: isQuranId, BACKUP_KEY: BACKUP_KEY,
    _state: state
  };
})(window.AR);
