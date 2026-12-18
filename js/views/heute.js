/* ============================================================
   views/heute.js – Quran: Tagesrunde, Vorarbeiten, Wiederholung
   (Lernlogik siehe qplan.js)
   ============================================================ */
window.AR = window.AR || {};
AR.views = AR.views || {};
(function (AR) {
  "use strict";
  var el = AR.ui.el, ui = AR.ui, qp = AR.qplan;

  var aheadN = 5;   // Wert des Vorarbeiten-Reglers (1–20)

  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  /* ---------- Übersicht ---------- */
  function render(main) {
    var t = qp.today();
    var view = el("div", { class: "view" });
    view.appendChild(ui.largeTitle("Heute", new Date().toLocaleDateString("de-DE",
      { weekday: "long", day: "numeric", month: "long" }),
      el("button", { class: "navbtn", "aria-label": "Einstellungen",
        onclick: function () { AR.app.go("settings"); }, html: ui.icon("gear") })));

    view.appendChild(todayCard(t));
    if (t.started) view.appendChild(aheadCard(main));
    view.appendChild(reviewCard());
    view.appendChild(progressCard());

    AR.ui.clear(main).appendChild(view);
  }

  function todayCard(t) {
    var card = el("div", { class: "card hero stack" });
    var n = qp.dailyNew();
    if (!t.started) {
      card.appendChild(el("div", { class: "hero-k", text: "Dein Lernplan" }));
      card.appendChild(el("div", { class: "hero-t", text: "Start " + qp.startLabel() }));
      card.appendChild(el("p", { class: "muted", text: (n === 1 ? "Dann kommt jeden Tag 1 neues Wort"
        : "Dann kommen jeden Tag " + n + " neue Wörter") +
        " – zuerst die häufigsten Wörter des Quran, deine eigene Liste am Ende." }));
      card.appendChild(el("button", { class: "btn btn-tinted block",
        onclick: function () { AR.app.go("grammatik"); } }, "Bis dahin: Grammatik ansehen"));
      return card;
    }
    if (!t.steps && !t.aheadOpen.length) {
      card.appendChild(el("div", { class: "hero-k", text: "Tagesrunde" }));
      card.appendChild(el("div", { class: "hero-t", text: "Alles erledigt 🎉" }));
      card.appendChild(el("p", { class: "muted", text: "Heute gibt es keine neuen Wörter und keine Wiederholungsfragen mehr. Gekonnte Wörter kannst du unten freiwillig wiederholen." }));
      return card;
    }

    card.appendChild(el("div", { class: "row", style: "justify-content:space-between" }, [
      el("div", {}, [
        el("div", { class: "hero-k", text: "Tagesrunde" }),
        el("div", { class: "hero-t", text: t.complete ? "Geschafft ✓" : "Noch " + plural(t.steps - t.stepsDone, "Schritt", "Schritte") })
      ]),
      ui.ring(t.steps ? t.stepsDone / t.steps : 1, t.steps ? Math.round(t.stepsDone / t.steps * 100) + "%" : "✓")
    ]));

    // Zahlen der Runde
    var lines = el("div", { class: "today-lines" });
    if (t.newTotal) lines.appendChild(line("Neue Wörter", t.newDone + " von " + t.newTotal));
    if (t.repTotal) lines.appendChild(line("Wiederholungsfragen", t.repDone + " von " + t.repTotal));
    if (t.ahead.length) lines.appendChild(line("Heute vorgearbeitet", plural(t.ahead.length, "Wort", "Wörter")));
    card.appendChild(lines);

    if (t.words.length) {
      var list = el("div", { class: "today-words" });
      t.words.forEach(function (w) {
        // Aufgedeckt, sobald beide Richtungen heute richtig beantwortet sind
        var done = qp.isIntroduced(w.id) && !qp.openDirs(w.id).length;
        list.appendChild(el("div", { class: "tw" + (done ? " ok" : "") }, [
          el("span", { class: "tw-de", text: done ? w.de : "?" }),
          ui.ar(w.ar, "tw-ar")
        ]));
      });
      card.appendChild(list);
    }
    if (!t.complete) {
      card.appendChild(el("p", { class: "muted small", style: "margin:0",
        text: "Je neues Wort: Lernkarte, dann je eine Frage Arabisch → Deutsch und Deutsch → Arabisch. Je Wiederholungswort: beide Richtungen." }));
    }
    if (t.repWaiting) {
      card.appendChild(el("p", { class: "muted small", style: "margin:0",
        text: plural(t.repWaiting, "weiteres Wort wartet", "weitere Wörter warten") +
          " auf Wiederholung – höchstens " + qp.REP_CAP + " Wiederholungsfragen am Tag, der Rest kommt morgen." }));
    }

    if (t.complete && !t.aheadOpen.length) {
      card.appendChild(el("p", { class: "muted", style: "margin:0", text: morgenText() }));
      var pr = qp.practiceItems();
      if (pr.length) card.appendChild(el("button", { class: "btn btn-tinted block",
        onclick: function () { startSession("practice", pr); } }, "Heutige Wörter nochmal üben"));
    } else {
      var started = t.stepsDone > 0 || t.complete;
      card.appendChild(el("button", { class: "btn btn-primary btn-lg block",
        onclick: function () { startSession("learn", qp.sessionItems()); } },
        t.complete ? "Vorgearbeitete Wörter fertig abfragen" : started ? "Weiterlernen" : "Lernen starten"));
    }
    return card;
  }
  function line(label, value) {
    return el("div", { class: "tl" }, [ el("span", { text: label }), el("b", { text: value }) ]);
  }

  /* Vorarbeiten: weitere neue Wörter, so viele man will */
  function aheadCard(main) {
    var card = el("div", { class: "card stack" });
    var next = qp.nextNew(20);
    card.appendChild(el("div", { class: "card-t", text: "Vorarbeiten" }));
    if (!next.length) {
      card.appendChild(el("div", { class: "muted small", text: "Es gibt keine weiteren neuen Wörter mehr." }));
      return card;
    }
    aheadN = Math.max(1, Math.min(20, aheadN, next.length));
    var preview = el("div", { class: "muted small" });
    var btn = el("button", { class: "btn btn-tinted block", onclick: function () {
      var items = qp.aheadItems(aheadN);
      if (items.length) startSession("ahead", items);
    } });
    var out = el("span", { class: "stepper-v", text: aheadN });
    function upd() {
      out.textContent = aheadN;
      btn.textContent = aheadN === 1 ? "1 weiteres Wort lernen" : aheadN + " weitere Wörter lernen";
      var names = next.slice(0, aheadN).map(function (w) { return w.de; });
      preview.textContent = "Als Nächstes: " + names.slice(0, 3).join(" · ") + (names.length > 3 ? " … (+" + (names.length - 3) + ")" : "");
    }
    function setN(v) { aheadN = Math.max(1, Math.min(Math.min(20, next.length), v)); upd(); }
    card.appendChild(el("div", { class: "setting ahead-row" }, [
      el("div", {}, [
        el("div", { class: "s-l", text: "Weitere neue Wörter" }),
        el("div", { class: "s-d", text: "Morgen geht der Plan danach weiter" })
      ]),
      el("div", { class: "stepper" }, [
        el("button", { type: "button", "aria-label": "Weniger", text: "−", onclick: function () { setN(aheadN - 1); } }),
        out,
        el("button", { type: "button", "aria-label": "Mehr", text: "+", onclick: function () { setN(aheadN + 1); } })
      ])
    ]));
    card.appendChild(preview);
    card.appendChild(btn);
    upd();
    return card;
  }

  function reviewCard() {
    var known = qp.knownWords().length;
    var due = qp.dueKnown();
    var card = el("div", { class: "card stack" });
    card.appendChild(el("div", { class: "row", style: "justify-content:space-between" }, [
      el("div", {}, [
        el("div", { class: "card-t", text: "Wiederholen" }),
        el("div", { class: "muted small", text: known
          ? (due.length ? (due.length === 1 ? "1 gekonntes Wort wäre" : due.length + " gekonnte Wörter wären") + " jetzt dran – freiwillig" : "Gerade nichts fällig")
          : "Sobald du Wörter kannst (3× richtig, an zwei Tagen)" })
      ]),
      due.length ? el("span", { class: "pill", text: due.length }) : null
    ]));
    if (known) {
      card.appendChild(el("button", { class: "btn btn-tinted block", onclick: function () {
        if (due.length) startSession("review", qp.reviewItems(due.slice(0, 30)));
        else startSession("review", qp.reviewItems(AR.data.shuffle(qp.knownWords()).slice(0, 20)));
      } }, due.length ? "Wiederholen" : "Gekonnte Wörter üben"));
    }
    return card;
  }

  function progressCard() {
    var c = qp.counts(), streak = qp.streak();
    var card = el("div", { class: "card stack" });
    card.appendChild(el("div", { class: "card-t", text: "Fortschritt" }));
    card.appendChild(el("div", { class: "kpis kpis-4" }, [
      kpi(c.known, "gekonnt"),
      kpi(c.learning, "in Arbeit"),
      kpi(c.neu, "noch neu"),
      kpi(streak, streak === 1 ? "Tag in Folge" : "Tage in Folge")
    ]));
    card.appendChild(el("p", { class: "muted small", style: "margin:0",
      text: "Von " + c.total + " Wörtern. Gekonnt heißt: 3× richtig, mindestens einmal in jede Richtung, an mindestens zwei Tagen. " +
        "Jede Karte zählt für sich – andere Formen eines Wortes und das gleiche Wort in deiner Liste zählen nicht mit." }));
    return card;
  }
  function morgenText() {
    var n = qp.dailyNew();
    return (n === 1 ? "Morgen kommt das nächste neue Wort" : "Morgen kommen die nächsten " + n + " neuen Wörter") +
      " – dazu die Wiederholungsfragen.";
  }
  function kpi(n, l) {
    return el("div", { class: "kpi" }, [ el("div", { class: "n", text: n }), el("div", { class: "l", text: l }) ]);
  }

  /* ---------- Lernrunde ----------
     mode: "learn" (Tagesrunde), "ahead" (Vorarbeiten),
           "review" (freiwillig, gekonnte Wörter), "practice" (zählt nicht) */
  var S = null;
  function startSession(mode, items) {
    if (!items || !items.length) { ui.toast("Gerade nichts offen"); AR.app.go("heute"); return; }
    S = { mode: mode, queue: items.slice(), total: items.length, done: 0,
      current: null, flipped: false,
      introduced: 0, right: 0, wrong: 0, newKnown: 0, lostKnown: 0, missed: {} };
    nextCard();
    AR.app.go("lernen");
  }
  function nextCard() {
    S.flipped = false;
    S.current = S.queue.length ? S.queue.shift() : null;
  }

  function renderSession(main) {
    if (!S) { AR.app.go("heute"); return; }
    var view = el("div", { class: "view session" });
    var titles = { learn: "Tagesrunde", ahead: "Vorarbeiten", review: "Wiederholen", practice: "Üben" };
    view.appendChild(el("div", { class: "session-bar" }, [
      el("button", { class: "navlink", onclick: function () { S = null; AR.app.go("heute"); } }, "Beenden"),
      el("div", { class: "session-title", text: titles[S.mode] }),
      el("span", { class: "progress-num muted", text: Math.min(S.done, S.total) + "/" + S.total })
    ]));
    view.appendChild(ui.progressBar(S.total ? S.done / S.total * 100 : 0));

    if (!S.current) { view.appendChild(doneScreen()); AR.ui.clear(main).appendChild(view); return; }

    var it = S.current, controls = el("div", { class: "answer-row" });
    if (it.kind === "study") {
      view.appendChild(ui.qcard(it.w, true, null, { study: true }));
      controls.appendChild(el("button", { class: "btn btn-primary btn-lg block", onclick: studied }, "Weiter"));
    } else {
      view.appendChild(ui.qcard(it.w, S.flipped, function () { flip(); }, { dir: it.dir }));
      if (!S.flipped) {
        controls.appendChild(el("button", { class: "btn btn-lg block", onclick: flip }, "Umdrehen"));
      } else {
        controls.appendChild(el("button", { class: "btn btn-lg answer no", onclick: function () { answer(false); } }, "Wusste ich nicht"));
        controls.appendChild(el("button", { class: "btn btn-lg answer yes", onclick: function () { answer(true); } }, "Wusste ich"));
      }
    }
    view.appendChild(controls);
    if (S.mode === "practice") view.appendChild(el("p", { class: "muted small center", text: "Übung – zählt nicht für den Fortschritt." }));
    AR.ui.clear(main).appendChild(view);
  }

  function studied() {
    if (!S || !S.current || S.current.kind !== "study") return;
    qp.introduce(S.current.w.id, S.mode === "ahead");
    S.introduced++; S.done++;
    nextCard();
    renderSession(document.getElementById("main"));
  }

  function flip() {
    if (!S || !S.current || S.current.kind !== "q" || S.flipped) return;
    S.flipped = true;
    renderSession(document.getElementById("main"));
  }

  function answer(knew) {
    if (!S || !S.current || !S.flipped) return;
    var it = S.current;
    if (S.mode !== "practice") {
      var r = qp.answer(it.w.id, it.dir, knew, S.mode === "review" ? "review" : "learn");
      if (r.becameKnown) S.newKnown++;
      if (r.lostKnown) S.lostKnown++;
    }
    if (knew) { S.right++; S.done++; }
    else {
      // Nicht gewusst: dieselbe Frage kommt in dieser Runde nach ein paar Karten wieder
      S.wrong++;
      S.missed[it.w.id] = true;
      S.queue.splice(Math.min(3, S.queue.length), 0, it);
    }
    nextCard();
    renderSession(document.getElementById("main"));
  }

  function doneScreen() {
    var msg = [], title = "Fertig";
    if (S.mode === "learn" || S.mode === "ahead") {
      var t = qp.today();
      title = S.mode === "ahead" ? "Vorgearbeitet" : (t.complete ? "Heute geschafft" : "Runde beendet");
      if (S.introduced) msg.push(plural(S.introduced, "neues Wort", "neue Wörter") + " eingeführt.");
      msg.push(plural(S.right, "Antwort", "Antworten") + " richtig, " + plural(S.wrong, "Mal", "Mal") + " nicht gewusst.");
      msg.push(S.newKnown ? plural(S.newKnown, "Wort", "Wörter") + " jetzt gekonnt." : "Noch kein Wort neu gekonnt – dafür braucht es 3 richtige Antworten an mindestens zwei Tagen.");
      msg.push(S.mode === "ahead" ? "Dein Tagesplan bleibt wie er ist; morgen geht es nach diesen Wörtern weiter." : morgenText());
    } else if (S.mode === "review") {
      var n = Object.keys(S.missed).length;
      msg.push(plural(S.right, "Antwort", "Antworten") + " richtig.");
      if (S.lostKnown || n) msg.push(plural(n, "Wort", "Wörter") + " nicht gewusst – " + (n === 1 ? "es kommt" : "sie kommen") + " ab morgen wieder in die Tagesrunde.");
    } else {
      msg.push(plural(S.right, "Antwort", "Antworten") + " richtig, " + plural(S.wrong, "Mal", "Mal") + " nicht gewusst. Diese Übung zählt nicht für den Fortschritt.");
    }
    return ui.doneScreen({
      emoji: "✓", title: title, subtitle: msg.join("\n"),
      buttons: [
        el("button", { class: "btn btn-primary block", onclick: function () { S = null; AR.app.go("heute"); } }, "Zur Übersicht")
      ]
    });
  }

  /* Tastatur: Leertaste/Enter = umdrehen bzw. weiter, 1 = nicht gewusst,
     2 = gewusst (auch Pfeil links/rechts) */
  function onKey(e) {
    if (!S || !S.current) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    var k = e.key;
    if (S.current.kind === "study") {
      if (k === " " || k === "Enter") { e.preventDefault(); studied(); }
      return;
    }
    if (!S.flipped && (k === " " || k === "Enter")) { e.preventDefault(); flip(); }
    else if (S.flipped && (k === "1" || k === "ArrowLeft")) { e.preventDefault(); answer(false); }
    else if (S.flipped && (k === "2" || k === "ArrowRight")) { e.preventDefault(); answer(true); }
  }

  function inSession() { return !!(S && S.current); }

  AR.views.heute = { render: render };
  AR.views.lernen = { render: renderSession, onKey: onKey, inSession: inSession };
})(window.AR);
