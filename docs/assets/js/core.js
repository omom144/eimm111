/* core.js — shared behaviour for every page.
   theme, menu, scroll reveals (Motion), progress (localStorage), steppers, count-up. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var M = window.Motion || null;

  var EE = (window.EE = window.EE || {});
  EE.reduced = function () { return !!mqReduce.matches; };
  EE.root = document.body.getAttribute("data-root") || "";
  EE.page = document.body.getAttribute("data-page") || "";

  /* ---------- storage (never throws: private mode / blocked storage) ---------- */
  var KEY = "eimm111-progress-v1";
  EE.store = {
    read: function () {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    },
    write: function (data) {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    },
    update: function (fn) { var d = this.read(); fn(d); this.write(d); return d; }
  };
  EE.markVisited = function (id) {
    EE.store.update(function (d) { d.visited = d.visited || {}; d.visited[id] = Date.now(); });
  };
  EE.saveQuiz = function (id, score, total) {
    EE.store.update(function (d) {
      d.quiz = d.quiz || {};
      var prev = d.quiz[id];
      if (!prev || score >= prev.score) d.quiz[id] = { score: score, total: total, at: Date.now() };
    });
  };
  EE.markLabDone = function (id) {
    EE.store.update(function (d) { d.labs = d.labs || {}; d.labs[id] = Date.now(); });
  };
  /** unit progress 0..1: visiting = 0.4, the rest scales with the best quiz score */
  EE.unitProgress = function (d, id) {
    var p = d.visited && d.visited[id] ? 0.4 : 0;
    var q = d.quiz && d.quiz[id];
    if (q) p = 0.4 + 0.6 * (q.score / q.total);
    return Math.min(1, p);
  };

  /* ---------- theme ---------- */
  function setTheme(t) {
    doc.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch (e) { /* ignore */ }
  }
  document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
    b.addEventListener("click", function () {
      setTheme(doc.getAttribute("data-theme") === "dark" ? "light" : "dark");
      document.dispatchEvent(new CustomEvent("themechange"));
    });
  });

  /* ---------- drawer menu ---------- */
  var drawer = document.getElementById("drawer");
  var backdrop = document.querySelector(".drawer-backdrop");
  var opener = document.querySelector("[data-menu-open]");
  function openMenu() {
    drawer.hidden = false; backdrop.hidden = false;
    opener.setAttribute("aria-expanded", "true");
    if (M && !EE.reduced()) {
      M.animate(drawer, { x: ["-100%", "0%"] }, { type: "spring", stiffness: 380, damping: 38 });
      M.animate(backdrop, { opacity: [0, 1] }, { duration: 0.2 });
    }
    var first = drawer.querySelector("button, a");
    if (first) first.focus();
    document.addEventListener("keydown", escClose);
  }
  function closeMenu() {
    opener.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", escClose);
    var done = function () { drawer.hidden = true; backdrop.hidden = true; opener.focus(); };
    if (M && !EE.reduced()) {
      M.animate(backdrop, { opacity: 0 }, { duration: 0.18 });
      M.animate(drawer, { x: "-100%" }, { duration: 0.22, ease: [0.4, 0, 1, 1] }).then(done);
    } else done();
  }
  function escClose(e) { if (e.key === "Escape") closeMenu(); }
  if (drawer && opener) {
    opener.addEventListener("click", openMenu);
    document.querySelectorAll("[data-menu-close]").forEach(function (el) { el.addEventListener("click", closeMenu); });
    drawer.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });
  }
  /* ---------- reading progress line ---------- */
  var line = document.querySelector("[data-progress-line]");
  if (line) {
    var ticking = false;
    var upd = function () {
      var max = doc.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      line.style.width = (p * 100).toFixed(2) + "%";
      ticking = false;
    };
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  /* ---------- reveal on scroll (Motion inView) ---------- */
  function revealAll() {
    document.querySelectorAll(".reveal, .stagger-item").forEach(function (el) { el.classList.add("is-in"); });
  }
  if (M && M.inView && M.animate && !EE.reduced()) {
    doc.classList.add("motion-ok");
    M.inView(".reveal", function (a) {
      var el = a && a.nodeType === 1 ? a : a.target;
      el.classList.add("is-in");
      M.animate(el, { opacity: [0, 1], y: [18, 0] }, { duration: 0.55, ease: [0.22, 1, 0.36, 1] });
    }, { amount: 0.12 });
    document.querySelectorAll("[data-stagger]").forEach(function (group) {
      M.inView(group, function () {
        var items = group.querySelectorAll(".stagger-item");
        items.forEach(function (it) { it.classList.add("is-in"); });
        M.animate(items, { opacity: [0, 1], y: [22, 0] }, { duration: 0.5, delay: M.stagger(0.06), ease: [0.22, 1, 0.36, 1] });
      }, { amount: 0.1 });
    });
    // safety net: anything still hidden after 2.5s becomes visible
    setTimeout(function () {
      document.querySelectorAll(".reveal:not(.is-in), .stagger-item:not(.is-in)").forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) el.classList.add("is-in");
      });
    }, 2500);
  } else {
    revealAll();
  }

  /* ---------- card glow follows the pointer (backlit effect) ---------- */
  document.addEventListener("pointermove", function (e) {
    var card = e.target.closest && e.target.closest("a.card");
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
    card.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
  }, { passive: true });
  if (M && M.press) {
    M.press(".btn, .choice, .seg button", function (el) {
      if (EE.reduced()) return;
      M.animate(el, { scale: 0.96 }, { type: "spring", stiffness: 600, damping: 30 });
      return function () { M.animate(el, { scale: 1 }, { type: "spring", stiffness: 500, damping: 22 }); };
    });
  }

  /* ---------- range inputs: coloured fill for WebKit ---------- */
  function paintRange(r) {
    var min = +r.min || 0, max = +r.max || 100;
    r.style.setProperty("--fill", ((r.value - min) / (max - min) * 100) + "%");
  }
  EE.paintRange = paintRange;
  document.addEventListener("input", function (e) { if (e.target.type === "range") paintRange(e.target); });
  document.querySelectorAll('input[type="range"]').forEach(paintRange);

  /* ---------- count-up numbers ---------- */
  EE.countUp = function (el, to, fmt, from) {
    fmt = fmt || function (v) { return String(Math.round(v)); };
    var start = typeof from === "number" ? from : (parseFloat(el.getAttribute("data-val")) || 0);
    el.setAttribute("data-val", to);
    if (!isFinite(to)) { el.textContent = fmt(to); return; }
    if (!M || EE.reduced() || start === to) { el.textContent = fmt(to); return; }
    if (el._anim) el._anim.stop();
    el._anim = M.animate(start, to, { duration: 0.6, ease: [0.22, 1, 0.36, 1], onUpdate: function (v) { el.textContent = fmt(v); } });
  };

  /* ---------- worked-example steppers ---------- */
  document.querySelectorAll(".stepper").forEach(function (st) {
    var steps = Array.prototype.slice.call(st.querySelectorAll(".steps > li"));
    if (steps.length < 2) return;
    var shown = 1;
    steps.forEach(function (s, i) { if (i > 0) s.classList.add("is-hidden"); });
    var ctr = document.createElement("div");
    ctr.className = "stepper-controls";
    ctr.innerHTML = '<button type="button" class="btn btn-primary btn-sm" data-next>الخطوة التالية</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-all>إظهار الحل كاملاً</button>' +
      '<span class="count" aria-live="polite"></span>';
    st.appendChild(ctr);
    var next = ctr.querySelector("[data-next]"), all = ctr.querySelector("[data-all]"), count = ctr.querySelector(".count");
    function sync() {
      count.textContent = "الخطوة " + shown + " من " + steps.length;
      var done = shown >= steps.length;
      next.disabled = done; all.disabled = done;
      if (done) next.textContent = "اكتمل الحل";
    }
    function show(el) {
      el.classList.remove("is-hidden");
      if (M && !EE.reduced()) M.animate(el, { opacity: [0, 1], y: [10, 0] }, { duration: 0.35, ease: [0.22, 1, 0.36, 1] });
    }
    next.addEventListener("click", function () { if (shown < steps.length) { show(steps[shown]); shown++; sync(); } });
    all.addEventListener("click", function () { while (shown < steps.length) { show(steps[shown]); shown++; } sync(); });
    sync();
  });

  /* ---------- home page progress ---------- */
  function paintProgress() {
    var d = EE.store.read();
    var total = 0, n = 0;
    document.querySelectorAll("[data-unit-progress]").forEach(function (bar) {
      var id = bar.getAttribute("data-unit-progress");
      var p = EE.unitProgress(d, id);
      bar.style.width = (p * 100).toFixed(0) + "%";
      total += p; n++;
      var st = document.querySelector('[data-unit-status="' + id + '"]');
      if (st) st.textContent = p >= 1 ? "مكتملة ✓" : p > 0 ? Math.round(p * 100) + "%" : "";
    });
    document.querySelectorAll("[data-lab-status]").forEach(function (st) {
      var id = st.getAttribute("data-lab-status");
      st.textContent = d.labs && d.labs[id] ? "أُنجزت ✓" : d.visited && d.visited[id] ? "تمت الزيارة" : "";
    });
    var overall = document.querySelector("[data-overall]");
    if (overall && n) {
      var labsDone = d.labs ? Object.keys(d.labs).length : 0;
      var labsTotal = document.querySelectorAll("[data-lab-status]").length || 1;
      var p = (total / n) * 0.7 + (labsDone / labsTotal) * 0.3;
      var bar = overall.querySelector(".progress-bar span");
      var txt = overall.querySelector("[data-overall-text]");
      requestAnimationFrame(function () { bar.style.width = Math.round(p * 100) + "%"; });
      if (txt) EE.countUp(txt, Math.round(p * 100), function (v) { return Math.round(v) + "%"; }, 0);
    }
  }
  EE.paintProgress = paintProgress;

  if (/^(unit|lab)-\d+$/.test(EE.page)) EE.markVisited(EE.page);
  paintProgress();

  var reset = document.querySelector("[data-reset-progress]");
  if (reset) reset.addEventListener("click", function () {
    if (window.confirm("هل تريد مسح تقدّمك المحفوظ في هذا المتصفح؟")) { EE.store.write({}); paintProgress(); }
  });

  /* ---------- offline support ---------- */
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(EE.root + "sw.js").catch(function () { /* offline cache is optional */ });
    });
  }
})();
