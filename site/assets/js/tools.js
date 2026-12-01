/* tools.js — engineering calculators. All maths comes from calc.js (tested). */
(function () {
  "use strict";
  var C = window.Calc, EE = window.EE || {}, M = window.Motion;
  var si = C.si;
  var PFX = {
    V: [{ t: "mV", f: 1e-3 }, { t: "V", f: 1 }, { t: "kV", f: 1e3 }],
    A: [{ t: "µA", f: 1e-6 }, { t: "mA", f: 1e-3 }, { t: "A", f: 1 }],
    R: [{ t: "Ω", f: 1 }, { t: "kΩ", f: 1e3 }, { t: "MΩ", f: 1e6 }],
    W: [{ t: "mW", f: 1e-3 }, { t: "W", f: 1 }, { t: "kW", f: 1e3 }]
  };
  var uid = 0;
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function sub(s) { return String(s).replace(/_([A-Za-z0-9]+)/g, "<sub>$1</sub>"); }
  function num(v) {
    v = String(v || "").trim().replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[،,]/g, ".");
    return v === "" ? null : (isNaN(+v) ? null : +v);
  }
  /** a numeric input with a unit/prefix select. kind: V | A | R | W | null */
  function qty(parent, label, kind, def, defUnit) {
    var id = "t" + (++uid);
    var units = PFX[kind] || null;
    var el = h('<div class="field"><label for="' + id + '">' + sub(label) + "</label>" +
      '<div class="input-unit"><input type="number" step="any" inputmode="decimal" id="' + id + '" value="' + (def === undefined || def === null ? "" : def) + '">' +
      (units ? '<select aria-label="الوحدة">' + units.map(function (u) { return '<option value="' + u.f + '"' + (u.t === defUnit ? " selected" : "") + ">" + u.t + "</option>"; }).join("") + "</select>" : "") +
      "</div></div>");
    parent.appendChild(el);
    var inp = el.querySelector("input"), sel = el.querySelector("select");
    return {
      get: function () { var n = num(inp.value); return n === null ? null : n * (sel ? +sel.value : 1); },
      set: function (v, unitT) { inp.value = v; if (sel && unitT) { for (var i = 0; i < sel.options.length; i++) if (sel.options[i].text === unitT) sel.selectedIndex = i; } },
      on: function (fn) { inp.addEventListener("input", fn); if (sel) sel.addEventListener("change", fn); },
      input: inp
    };
  }
  function results(parent, list) {
    var wrap = h('<div class="readouts" aria-live="polite"></div>');
    var map = {};
    list.forEach(function (r) {
      var d = h('<div class="readout ' + (r.cls || "") + '"><span>' + sub(r.label) + "</span><b>—</b></div>");
      wrap.appendChild(d); map[r.key] = d.querySelector("b");
    });
    parent.appendChild(wrap);
    return {
      set: function (k, value, unit, sig) {
        var b = map[k];
        if (value === null || value === undefined || !isFinite(value)) { b.textContent = "—"; b.removeAttribute("data-val"); return; }
        if (EE.countUp && unit !== "%") EE.countUp(b, value, function (v) { return si(v, unit, sig || 4); });
        else if (EE.countUp) EE.countUp(b, value, function (v) { return v.toFixed(1) + "%"; });
        else b.textContent = unit === "%" ? value.toFixed(1) + "%" : si(value, unit, sig || 4);
      },
      text: function (k, t) { map[k].textContent = t; map[k].removeAttribute("data-val"); }
    };
  }
  function exampleBtn(parent, fn, label) {
    var b = h('<button type="button" class="btn btn-sm btn-ghost">' + (label || "مثال") + "</button>");
    b.addEventListener("click", fn); parent.appendChild(b); return b;
  }
  function note(parent) { var p = h('<p class="sim-msg" role="status"></p>'); parent.appendChild(p); return { set: function (t, type) { p.innerHTML = window.UI && window.UI.iso ? window.UI.iso(sub(t)) : sub(t); p.className = "sim-msg" + (type ? " " + type : ""); } }; }

  /** semicircle gauge 0..max with an animated needle */
  function gauge(parent, label) {
    var NS = "http://www.w3.org/2000/svg";
    var wrap = h('<div class="gauge"><svg viewBox="0 0 200 120" role="img" aria-label="' + label + '">' +
      '<path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--surface-3)" stroke-width="14" stroke-linecap="round"/>' +
      '<path class="g-ok" d="M20 100 A80 80 0 0 1 140 30.7" fill="none" stroke="var(--ok)" stroke-width="14" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M140 30.7 A80 80 0 0 1 180 100" fill="none" stroke="var(--bad)" stroke-width="14" stroke-linecap="round" opacity=".55"/>' +
      '<g class="needle" style="transform-origin:100px 100px;transform-box:view-box"><line x1="100" y1="100" x2="100" y2="32" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round"/></g>' +
      '<circle cx="100" cy="100" r="7" fill="var(--brand)"/><text x="20" y="118" class="tick" text-anchor="middle">0</text><text x="140" y="22" class="tick" text-anchor="middle">100%</text><text x="180" y="118" class="tick" text-anchor="middle">150%</text>' +
      "</svg></div>");
    parent.appendChild(wrap);
    var needle = wrap.querySelector(".needle");
    var cur = -90, anim = null;
    function put(d) { cur = d; needle.style.transform = "rotate(" + d.toFixed(2) + "deg)"; }
    put(-90);
    void NS;
    return {
      set: function (ratio) {
        var deg = -90 + Math.max(0, Math.min(1.5, ratio)) / 1.5 * 180;
        if (anim) anim.stop();
        // animate the angle as a number so the pivot stays at the gauge centre
        if (M && !(EE.reduced && EE.reduced())) anim = M.animate(cur, deg, { type: "spring", stiffness: 140, damping: 16, onUpdate: put });
        else put(deg);
      }
    };
  }

  var T = {};

  T.ohm = function (box) {
    var V = qty(box, "الجهد V", "V", 12, "V"), I = qty(box, "التيار I", "A", "", "A"), R = qty(box, "المقاومة R", "R", 4, "Ω"), P = qty(box, "القدرة P", "W", "", "W");
    var rating = h('<div class="field"><label>القدرة المقننة للمقاومة (للمقارنة)</label><select><option value="0.125">⅛ W</option><option value="0.25" selected>¼ W</option><option value="0.5">½ W</option><option value="1">1 W</option><option value="2">2 W</option><option value="5">5 W</option><option value="1e9">بدون</option></select></div>');
    box.appendChild(rating);
    var rs = results(box, [{ key: "V", label: "V", cls: "v" }, { key: "I", label: "I", cls: "i" }, { key: "R", label: "R", cls: "r" }, { key: "P", label: "P", cls: "p" }]);
    var g = gauge(box, "مؤشر القدرة نسبة إلى القدرة المقننة");
    var n = note(box);
    var row = h('<div class="btn-row"></div>'); box.appendChild(row);
    exampleBtn(row, function () { V.set(12, "V"); I.set(""); R.set(4, "Ω"); P.set(""); calc(); }, "مثال: 12 V و 4 Ω");
    exampleBtn(row, function () { V.set(""); I.set(2, "mA"); R.set(4.7, "kΩ"); P.set(""); calc(); }, "مثال: 2 mA و 4.7 kΩ");
    exampleBtn(row, function () { V.set(""); I.set(""); R.set(1, "kΩ"); P.set(0.25, "W"); calc(); }, "حدود مقاومة ¼ W");
    function calc() {
      var given = { V: V.get(), I: I.get(), R: R.get(), P: P.get() };
      var count = Object.keys(given).filter(function (k) { return given[k] !== null; }).length;
      if (count < 2) { ["V", "I", "R", "P"].forEach(function (k) { rs.text(k, "—"); }); n.set("أدخل قيمتين على الأقل."); return; }
      if (count > 2) { n.set("أدخلت أكثر من قيمتين: سيُستخدم أول زوج متاح بالترتيب (V، I، R، P). امسح الخانات الزائدة لتجنب التعارض.", "warn"); }
      var pick = {}, k2 = 0;
      ["V", "I", "R", "P"].forEach(function (k) { if (given[k] !== null && k2 < 2) { pick[k] = given[k]; k2++; } });
      var r = C.solveOhm(pick);
      if (!r || !isFinite(r.V) || !isFinite(r.I)) { n.set("لا يمكن الحل بهذه القيم (قسمة على صفر).", "bad"); return; }
      rs.set("V", r.V, "V"); rs.set("I", r.I, "A"); rs.set("R", r.R, "Ω"); rs.set("P", r.P, "W");
      var pr = +rating.querySelector("select").value, ratio = r.P / pr;
      g.set(pr > 1e6 ? 0 : ratio);
      if (count === 2) {
        if (pr < 1e6 && ratio > 1) n.set("⚠ القدرة " + si(r.P, "W") + " تتجاوز القدرة المقننة (" + si(pr, "W") + "). اختر مقاومة بقدرة أعلى.", "bad");
        else if (pr < 1e6) n.set("القدرة " + Math.round(ratio * 100) + "% من المقننة. " + (ratio > 0.7 ? "يُفضّل هامش أمان أكبر." : "ضمن الحد الآمن."), ratio > 0.7 ? "warn" : "ok");
        else n.set("");
      }
    }
    [V, I, R, P].forEach(function (q) { q.on(calc); });
    rating.querySelector("select").addEventListener("change", calc);
    calc();
  };

  T.equiv = function (box) {
    var mode = "ser";
    var seg = h('<div class="seg" role="group"><button type="button" aria-pressed="true" data-m="ser">توالي</button><button type="button" aria-pressed="false" data-m="par">توازي</button></div>');
    box.appendChild(seg);
    var list = h('<div style="margin-top:10px"></div>'); box.appendChild(list);
    var items = [];
    function add(v, u) { var q = qty(list, "R" + (items.length + 1), "R", v, u || "Ω"); q.on(calc); items.push(q); calc(); }
    var row = h('<div class="btn-row"></div>'); box.appendChild(row);
    exampleBtn(row, function () { add(""); }, "+ مقاومة");
    exampleBtn(row, function () { if (items.length > 2) { items.pop(); list.removeChild(list.lastElementChild); calc(); } }, "− حذف الأخيرة");
    exampleBtn(row, function () { set([100, 220, 330], "ser"); }, "مثال توالي");
    exampleBtn(row, function () { set([6, 3], "par"); }, "مثال توازي");
    var rs = results(box, [{ key: "RT", label: "R_T", cls: "r" }, { key: "G", label: "G_T = 1/R_T" }]);
    var n = note(box);
    function set(vals, m) {
      list.innerHTML = ""; items = [];
      vals.forEach(function (v) { add(v); });
      setMode(m);
    }
    function setMode(m) { mode = m; seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.m === m)); }); calc(); }
    seg.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) setMode(b.dataset.m); });
    function calc() {
      var vals = items.map(function (q) { return q.get(); }).filter(function (v) { return v !== null; });
      if (vals.length < 2) { rs.text("RT", "—"); rs.text("G", "—"); n.set("أدخل مقاومتين على الأقل."); return; }
      if (vals.some(function (v) { return v < 0; })) { n.set("المقاومة لا تكون سالبة.", "bad"); return; }
      var RT = mode === "ser" ? C.series(vals) : C.parallel(vals);
      rs.set("RT", RT, "Ω"); rs.set("G", RT ? 1 / RT : Infinity, "S");
      var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
      n.set(mode === "ser" ? "تحقق: R_T أكبر من أكبر مقاومة (" + si(mx, "Ω") + ") ✓" : "تحقق: R_T أصغر من أصغر مقاومة (" + si(mn, "Ω") + ") ✓", "ok");
    }
    set([100, 220, 330], "ser");
  };

  T.color = function (box) {
    var five = false;
    var seg = h('<div class="seg" role="group"><button type="button" aria-pressed="true" data-n="4">4 حلقات</button><button type="button" aria-pressed="false" data-n="5">5 حلقات</button></div>');
    box.appendChild(seg);
    var NS = "http://www.w3.org/2000/svg";
    var fig = h('<div class="rcode" style="margin:12px 0"><svg viewBox="0 0 420 110" role="img" aria-label="رسم المقاومة بحلقاتها"></svg></div>');
    box.appendChild(fig);
    var svg = fig.querySelector("svg");
    var pick = h('<div class="band-pickers"></div>'); box.appendChild(pick);
    var rs = results(box, [{ key: "v", label: "القيمة", cls: "r" }, { key: "range", label: "المدى المقبول" }]);
    var DIG = C.COLORS.filter(function (c) { return c.digit !== undefined; });
    var MUL = C.COLORS.filter(function (c) { return c.mult !== undefined; });
    var TOL = C.COLORS.filter(function (c) { return c.tol !== undefined; });
    var sels = [];
    function mkSel(label, opts, def) {
      var f = h('<div class="field"><label>' + label + "</label><select>" + opts.map(function (c) { return '<option value="' + c.key + '"' + (c.key === def ? " selected" : "") + ">" + c.ar + "</option>"; }).join("") + "</select></div>");
      pick.appendChild(f);
      var s = f.querySelector("select"); s.addEventListener("change", calc); return s;
    }
    function build() {
      pick.innerHTML = ""; pick.classList.toggle("five", five);
      sels = five
        ? [mkSel("الرقم 1", DIG, "yellow"), mkSel("الرقم 2", DIG, "violet"), mkSel("الرقم 3", DIG, "black"), mkSel("المضاعف", MUL, "brown"), mkSel("السماحية", TOL, "brown")]
        : [mkSel("الرقم 1", DIG, "yellow"), mkSel("الرقم 2", DIG, "violet"), mkSel("المضاعف", MUL, "red"), mkSel("السماحية", TOL, "gold")];
      calc();
    }
    function draw(keys) {
      svg.innerHTML = '<path d="M10 55 H90 M330 55 H410" stroke="var(--wire)" stroke-width="5" stroke-linecap="round"/><rect x="90" y="25" width="240" height="60" rx="26" fill="#d8c3a0" stroke="#a98b5c" stroke-width="2"/>';
      var xs = five ? [120, 150, 180, 210, 290] : [125, 160, 195, 285];
      keys.forEach(function (k, i) {
        var r = document.createElementNS(NS, "rect");
        r.setAttribute("x", xs[i]); r.setAttribute("y", 25); r.setAttribute("width", 16); r.setAttribute("height", 60); r.setAttribute("fill", C.COLOR_BY_KEY[k].hex);
        svg.appendChild(r);
      });
    }
    function calc() {
      var keys = sels.map(function (s) { return s.value; });
      draw(keys);
      var digits = keys.slice(0, five ? 3 : 2), mult = keys[five ? 3 : 2], tol = keys[five ? 4 : 3];
      var r = C.colorCode(digits, mult, tol);
      if (!r) { rs.text("v", "—"); return; }
      rs.text("v", si(r.value, "Ω", 4) + " ±" + r.tol + "%");
      rs.text("range", si(r.min, "Ω", 4) + " – " + si(r.max, "Ω", 4));
    }
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      five = b.dataset.n === "5";
      seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      build();
    });
    build();
  };

  T.vdiv = function (box) {
    var vin = qty(box, "V_in", "V", 12, "V"), r1 = qty(box, "R₁ (العلوية)", "R", 1, "kΩ"), r2 = qty(box, "R₂ (السفلية — الخرج عليها)", "R", 2, "kΩ"), rl = qty(box, "R_L حِمل (اتركه فارغاً بدون حِمل)", "R", "", "kΩ");
    var rs = results(box, [{ key: "vo", label: "V_out", cls: "v" }, { key: "i", label: "تيار المقسّم", cls: "i" }]);
    var n = note(box);
    var row = h('<div class="btn-row"></div>'); box.appendChild(row);
    exampleBtn(row, function () { vin.set(12, "V"); r1.set(1, "kΩ"); r2.set(2, "kΩ"); rl.set(""); calc(); }, "مثال: 8 V");
    exampleBtn(row, function () { vin.set(12, "V"); r1.set(1, "kΩ"); r2.set(2, "kΩ"); rl.set(2, "kΩ"); calc(); }, "مثال أثر التحميل");
    function calc() {
      var V = vin.get(), a = r1.get(), b = r2.get(), L = rl.get();
      if (V === null || !a || !b) { rs.text("vo", "—"); rs.text("i", "—"); n.set(""); return; }
      var vo0 = C.voltageDivider(V, a, b), vo = L ? C.loadedDivider(V, a, b, L) : vo0;
      rs.set("vo", vo, "V"); rs.set("i", (V - vo) / a, "A");
      n.set(L ? "بدون حِمل كان الخرج " + si(vo0, "V") + "، والحِمل خفّضه بنسبة " + ((1 - vo / vo0) * 100).toFixed(1) + "%." : "V_out = V_in × R₂/(R₁ + R₂)", L ? "warn" : "");
    }
    [vin, r1, r2, rl].forEach(function (q) { q.on(calc); }); calc();
  };

  T.idiv = function (box) {
    var it = qty(box, "التيار الكلي I_T", "A", 30, "mA"), r1 = qty(box, "R₁", "R", 1, "kΩ"), r2 = qty(box, "R₂", "R", 2, "kΩ");
    var rs = results(box, [{ key: "i1", label: "I₁", cls: "i" }, { key: "i2", label: "I₂", cls: "i" }, { key: "v", label: "الجهد على الفرعين", cls: "v" }]);
    var row = h('<div class="btn-row"></div>'); box.appendChild(row);
    exampleBtn(row, function () { it.set(30, "mA"); r1.set(1, "kΩ"); r2.set(2, "kΩ"); calc(); }, "مثال الوحدة 5");
    exampleBtn(row, function () { it.set(6, "A"); r1.set(6, "Ω"); r2.set(3, "Ω"); calc(); }, "مثال 6 A");
    function calc() {
      var I = it.get(), a = r1.get(), b = r2.get();
      if (I === null || !a || !b) { ["i1", "i2", "v"].forEach(function (k) { rs.text(k, "—"); }); return; }
      var d = C.currentDivider(I, a, b);
      rs.set("i1", d.I1, "A"); rs.set("i2", d.I2, "A"); rs.set("v", d.I1 * a, "V");
    }
    [it, r1, r2].forEach(function (q) { q.on(calc); }); calc();
  };

  T.wire = function (box) {
    var mat = h('<div class="field"><label>المادة</label><select>' + Object.keys(C.RESISTIVITY).map(function (k) { return '<option value="' + k + '">' + C.RESISTIVITY[k].name + " (ρ = " + C.RESISTIVITY[k].rho.toExponential(3).replace("e", "×10^") + " Ω·m)</option>"; }).join("") + "</select></div>");
    box.appendChild(mat);
    var L = qty(box, "الطول L (متر)", null, 100), A = qty(box, "مساحة المقطع A (mm²)", null, 1.5);
    var rs = results(box, [{ key: "R", label: "R", cls: "r" }, { key: "G", label: "G", cls: "" }]);
    var n = note(box);
    var row = h('<div class="btn-row"></div>'); box.appendChild(row);
    exampleBtn(row, function () { mat.querySelector("select").value = "copper"; L.set(100); A.set(1.5); calc(); }, "مثال الوحدة 1");
    function calc() {
      var rho = C.RESISTIVITY[mat.querySelector("select").value].rho, l = L.get(), a = A.get();
      if (!l || !a) { rs.text("R", "—"); rs.text("G", "—"); return; }
      var R = C.wireResistance(rho, l, a * 1e-6);
      rs.set("R", R, "Ω"); rs.set("G", 1 / R, "S");
      n.set("لاحظ: A بالـ mm² تُحوَّل إلى m² بضربها في 10⁻⁶. القيم عند 20°C وتزيد بارتفاع الحرارة.");
    }
    mat.querySelector("select").addEventListener("change", calc); L.on(calc); A.on(calc); calc();
  };

  T.energy = function (box) {
    var P = qty(box, "قدرة الجهاز P", "W", 2000, "W"), hrs = qty(box, "ساعات التشغيل يومياً", null, 3), days = qty(box, "عدد الأيام", null, 30), price = qty(box, "سعر الكيلوواط ساعة (اختياري، من فاتورتك)", null, "");
    var rs = results(box, [{ key: "d", label: "الطاقة يومياً", cls: "p" }, { key: "t", label: "الطاقة الكلية", cls: "p" }, { key: "j", label: "بالجول" }, { key: "c", label: "التكلفة التقديرية" }]);
    function calc() {
      var p = P.get(), hh = hrs.get(), dd = days.get(), pr = price.get();
      if (p === null || hh === null) { ["d", "t", "j", "c"].forEach(function (k) { rs.text(k, "—"); }); return; }
      var day = C.energyKWh(p, hh), tot = day * (dd || 1);
      rs.text("d", +day.toFixed(3) + " kWh"); rs.text("t", +tot.toFixed(3) + " kWh"); rs.set("j", tot * 3.6e6, "J", 3);
      rs.text("c", pr ? (+(tot * pr).toFixed(2)) + " ريال" : "أدخل السعر");
    }
    [P, hrs, days, price].forEach(function (q) { q.on(calc); }); calc();
  };

  T.mpt = function (box) {
    var v = qty(box, "V_Th", "V", 4, "V"), rt = qty(box, "R_Th", "R", 2, "Ω"), rl = qty(box, "R_L", "R", 6, "Ω");
    var rs = results(box, [{ key: "i", label: "I_L", cls: "i" }, { key: "p", label: "P_L", cls: "p" }, { key: "pm", label: "P_max (عند R_L = R_Th)", cls: "p" }, { key: "in", label: "نورتن I_N", cls: "i" }]);
    var g = gauge(box, "قدرة الحمل نسبة إلى القدرة العظمى");
    var n = note(box);
    function calc() {
      var V = v.get(), Rt = rt.get(), R = rl.get();
      if (V === null || !Rt || R === null) return;
      var ld = C.loadOnThevenin(V, Rt, R), pm = C.maxPower(V, Rt);
      rs.set("i", ld.I, "A"); rs.set("p", ld.P, "W"); rs.set("pm", pm, "W"); rs.set("in", V / Rt, "A");
      g.set(ld.P / pm);
      n.set("الحِمل يأخذ " + Math.round(ld.P / pm * 100) + "% من أقصى قدرة ممكنة، والكفاءة " + Math.round(R / (R + Rt) * 100) + "%.", Math.abs(R - Rt) / Rt < 0.02 ? "ok" : "");
    }
    [v, rt, rl].forEach(function (q) { q.on(calc); }); calc();
  };

  document.querySelectorAll("[data-tool]").forEach(function (el) {
    var fn = T[el.getAttribute("data-tool")];
    if (fn) { try { fn(el); } catch (e) { el.textContent = "تعذّر تشغيل الحاسبة."; if (window.console) console.error(e); } }
  });
})();
