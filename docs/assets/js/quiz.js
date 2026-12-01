/* quiz.js — unit quizzes and the comprehensive quiz. Instant feedback with an explanation;
   best scores are saved in localStorage through EE.saveQuiz. */
(function () {
  "use strict";
  var BANK = window.QUIZ || {}, TITLES = window.QUIZ_TITLES || {};
  var EE = window.EE || {}, M = window.Motion;
  var KEYS = ["أ", "ب", "ج", "د"];
  function sub(s) { return String(s).replace(/_([A-Za-z0-9]+)/g, "<sub>$1</sub>"); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /** render a list of questions into `box`; onDone(score, total, perQuestion) */
  function run(box, questions, opts) {
    opts = opts || {};
    box.innerHTML = "";
    var answered = 0, score = 0, results = [];
    var bar = null, barFill = null, barTxt = null;
    if (opts.progress) {
      bar = document.createElement("div"); bar.className = "quiz-bar";
      bar.innerHTML = '<div class="progress-bar"><span></span></div><b class="num" aria-live="polite">0 / ' + questions.length + "</b>";
      box.appendChild(bar); barFill = bar.querySelector(".progress-bar span"); barTxt = bar.querySelector("b");
    }
    questions.forEach(function (q, qi) {
      var order = shuffle(q.c.map(function (_, i) { return i; }));
      var card = document.createElement("div");
      card.className = "quiz-q";
      card.innerHTML = '<h3><span class="qn">' + (qi + 1) + "</span><span>" + sub(q.q) + "</span></h3>" +
        (opts.tag ? '<p class="muted small" style="margin:-4px 0 8px">' + opts.tag(q) + "</p>" : "") +
        '<div class="choices" role="group" aria-label="الخيارات"></div>';
      var ch = card.querySelector(".choices");
      order.forEach(function (ci, k) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "choice";
        b.innerHTML = '<span class="key">' + KEYS[k] + "</span><span>" + sub(q.c[ci]) + "</span>";
        b.addEventListener("click", function () { pick(card, ch, b, ci === q.a, q, qi); });
        b.dataset.correct = ci === q.a ? "1" : "0";
        ch.appendChild(b);
      });
      box.appendChild(card);
    });

    function pick(card, ch, btn, ok, q, qi) {
      var btns = ch.querySelectorAll(".choice");
      btns.forEach(function (b) { b.disabled = true; if (b.dataset.correct === "1") b.classList.add("correct"); });
      var ex = document.createElement("div");
      ex.className = "explain " + (ok ? "ok" : "bad");
      ex.innerHTML = "<b>" + (ok ? "إجابة صحيحة ✓ " : "إجابة غير صحيحة ✗ ") + "</b>" + sub(q.e);
      card.appendChild(ex);
      if (ok) { score++; btn.classList.add("glow-ok"); }
      else { btn.classList.add("wrong"); card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake"); }
      if (M && !(EE.reduced && EE.reduced())) M.animate(ex, { opacity: [0, 1], y: [8, 0] }, { duration: 0.3 });
      results[qi] = { ok: ok, q: q };
      answered++;
      if (bar) {
        barFill.style.width = (answered / questions.length * 100) + "%";
        barTxt.textContent = answered + " / " + questions.length;
      }
      if (answered === questions.length) finish();
    }

    function finish() {
      var res = document.createElement("div");
      res.className = "score block";
      var pct = Math.round(score / questions.length * 100);
      var verdict = pct >= 90 ? "ممتاز! أنت متمكن من المحتوى." : pct >= 70 ? "جيد جداً، راجع الأسئلة التي أخطأت فيها." : "تحتاج مراجعة الشرح والأمثلة ثم أعد المحاولة.";
      res.innerHTML = '<span class="muted">نتيجتك</span><b class="num" data-score>0 / ' + questions.length + "</b><p>" + verdict + "</p>" +
        (opts.breakdown ? opts.breakdown(results) : "") +
        '<div class="btn-row" style="justify-content:center"><button type="button" class="btn btn-primary" data-retry>أعد الاختبار</button></div>';
      box.appendChild(res);
      var s = res.querySelector("[data-score]");
      if (EE.countUp) EE.countUp(s, score, function (v) { return Math.round(v) + " / " + questions.length; }, 0);
      else s.textContent = score + " / " + questions.length;
      res.querySelector("[data-retry]").addEventListener("click", function () {
        if (opts.onRetry) opts.onRetry(); else run(box, questions, opts);
        box.scrollIntoView({ behavior: EE.reduced && EE.reduced() ? "auto" : "smooth", block: "start" });
      });
      if (opts.onDone) opts.onDone(score, questions.length, results);
    }
  }

  // unit quizzes
  document.querySelectorAll("[data-quiz]").forEach(function (box) {
    var id = box.getAttribute("data-quiz");
    var qs = BANK[id];
    if (!qs) return;
    run(box, qs, {
      onDone: function (score, total) { if (EE.saveQuiz) EE.saveQuiz(id, score, total); }
    });
  });

  // comprehensive quiz: 3 random questions from every unit
  var finalBox = document.querySelector("[data-quiz-final]");
  if (finalBox) {
    var start = function () {
      var pool = [];
      Object.keys(BANK).forEach(function (uid) {
        shuffle(BANK[uid]).slice(0, 3).forEach(function (q) { pool.push(Object.assign({ unit: uid }, q)); });
      });
      run(finalBox, shuffle(pool), {
        progress: true,
        tag: function (q) { return "الوحدة " + parseInt(q.unit.slice(5), 10) + ": " + (TITLES[q.unit] || ""); },
        breakdown: function (results) {
          var per = {};
          results.forEach(function (r) { var u = r.q.unit; per[u] = per[u] || [0, 0]; per[u][1]++; if (r.ok) per[u][0]++; });
          var rows = Object.keys(per).sort().map(function (u) {
            var p = per[u], weak = p[0] < p[1];
            return "<tr><td><a href=\"units/" + u + ".html\">الوحدة " + parseInt(u.slice(5), 10) + ": " + (TITLES[u] || "") + "</a></td><td class=\"n\">" + p[0] + " / " + p[1] + "</td><td>" + (weak ? "راجع الوحدة" : "✓") + "</td></tr>";
          }).join("");
          return '<div class="table-wrap" style="text-align:start"><table class="data"><thead><tr><th>الوحدة</th><th class="n">الصحيح</th><th>التوصية</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
        },
        onDone: function (score, total) { if (EE.saveQuiz) EE.saveQuiz("final", score, total); },
        onRetry: start
      });
    };
    start();
  }
})();
