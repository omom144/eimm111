/* sims.js — the virtual lab. One simulation per experiment (data-sim="…").
   Each sim: IEC schematic + live current flow (circuit.js / anime.js) + virtual meters +
   a readings table the trainee fills in and the site checks (Readings).
   Resistors get a realistic "actual" value within their tolerance, like real lab parts. */
(function () {
  "use strict";
  var U = window.UI, Plot = window.Plot, K = window.Circuit, C = window.Calc, EE = window.EE || {};
  var si = C.si, F = U.fmt;
  var LAB = document.body.getAttribute("data-page");
  var RV = [100, 220, 330, 470, 680, 1000, 1500, 2200, 3300, 4700, 6800, 10000];
  function rOpts(list) { return (list || RV).map(function (x) { return { v: x, t: si(x, "Ω") }; }); }
  function h(t, a, html) { return U.h(t, a, html); }
  /** a resistor's real value: nominal ± up to 80% of its 5% tolerance, fixed for this visit */
  var actualCache = {};
  function actual(key, nominal) {
    if (!actualCache[key] || actualCache[key].n !== nominal) {
      var dev = (Math.random() * 2 - 1) * 0.04;
      actualCache[key] = { n: nominal, v: C.round(nominal * (1 + dev), 0) || nominal };
    }
    return actualCache[key].v;
  }
  function lcd(parent, label) {
    var w = h("div", { class: "field" }, '<span class="label">' + U.sub(label) + '</span><div class="lcd" aria-live="polite"><span data-v>0.00</span><small data-u></small></div>');
    parent.appendChild(w);
    var v = w.querySelector("[data-v]"), u = w.querySelector("[data-u]");
    return { el: w, set: function (val, unit) { v.textContent = val; u.textContent = unit || ""; } };
  }
  /** meter-style text: value with SI prefix, 3 significant digits, zeros kept */
  function meter(value, unit) {
    var s = si(value, unit, 3, true).split(" ");
    return { v: s[0], u: s[1] || unit };
  }
  function fresh(stage, opts) {
    var old = stage.querySelector("svg.ckt"); if (old) old.remove();
    var bar = stage.querySelector(".sim-toolbar"); if (bar) bar.remove();
    var ck = K.create(stage, opts);
    ck.toolbar(stage);
    return ck;
  }
  function parseNum(s) {
    if (s === null || s === undefined) return NaN;
    s = String(s).trim().replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[،,]/g, ".");
    return s === "" ? NaN : Number(s);
  }

  /* ---------- readings table (filled by the trainee, checked by the site) ---------- */
  function Readings(box, o) {
    var wrap = h("div", { class: "readings-box" });
    box.appendChild(wrap);
    var head = o.cols.map(function (c) { return "<th>" + U.sub(c.label) + (c.unitLabel ? ' <span class="muted">(' + c.unitLabel + ")</span>" : "") + "</th>"; }).join("");
    wrap.innerHTML = '<div class="table-wrap"><table class="data readings"><thead><tr><th class="n">#</th>' + head + '<th class="n">✓</th></tr></thead><tbody></tbody></table></div>' +
      '<div class="btn-row"><button type="button" class="btn btn-primary" data-rec>سجّل القراءة الحالية</button><button type="button" class="btn" data-chk>تحقق من حساباتي</button><button type="button" class="btn btn-ghost" data-clr>مسح الجدول</button></div>';
    var tbody = wrap.querySelector("tbody");
    var msg = U.msg(wrap);
    msg.set(o.hint || "سجّل القراءات ثم أكمل الخانات المطلوبة واضغط «تحقق».");
    var rows = [];
    function addRow(data) {
      if (o.maxRows && rows.length >= o.maxRows) { msg.set("الجدول ممتلئ (" + o.maxRows + " صفوف). امسح الجدول لتبدأ من جديد.", "warn"); return; }
      var tr = document.createElement("tr");
      var cells = '<td class="n">' + (rows.length + 1) + "</td>";
      o.cols.forEach(function (c) {
        if (c.input) cells += '<td data-th="' + c.label + '"><input type="number" step="any" inputmode="decimal" aria-label="' + c.label + '" data-k="' + c.key + '"></td>';
        else cells += '<td data-th="' + c.label + '" class="num">' + (c.fmt ? c.fmt(data[c.key], data) : data[c.key]) + "</td>";
      });
      cells += '<td class="state n"></td>';
      tr.innerHTML = cells;
      tbody.appendChild(tr);
      rows.push({ data: data, tr: tr });
      var first = tr.querySelector("input"); if (first) first.focus({ preventScroll: true });
      if (o.onChange) o.onChange(rows);
    }
    wrap.querySelector("[data-rec]").addEventListener("click", function () {
      var d = o.capture();
      if (!d) return;
      if (d.error) { msg.set(d.error, "warn"); return; }
      addRow(d);
      msg.set("تم تسجيل القراءة رقم " + rows.length + ". أكمل الحساب في الخانات الفارغة.");
    });
    wrap.querySelector("[data-clr]").addEventListener("click", function () {
      tbody.innerHTML = ""; rows = []; msg.set(o.hint || ""); if (o.onChange) o.onChange(rows);
    });
    wrap.querySelector("[data-chk]").addEventListener("click", check);
    function check() {
      if (!rows.length) { msg.set("لا توجد قراءات بعد. اضغط «سجّل القراءة الحالية» أولاً.", "warn"); return; }
      var allOk = true, empty = false;
      rows.forEach(function (r) {
        var ok = true;
        o.cols.forEach(function (c) {
          if (!c.input) return;
          var inp = r.tr.querySelector('[data-k="' + c.key + '"]');
          var val = parseNum(inp.value);
          if (isNaN(val)) { ok = false; empty = true; return; }
          var want = c.expect(r.data) / (c.scale || 1);
          var good = C.close(val, want, c.tol || 2) || Math.abs(val - want) < (c.abs || 1e-6);
          inp.style.borderColor = good ? "var(--ok)" : "var(--bad)";
          inp.title = good ? "صحيح" : "القيمة المتوقعة تقريباً " + (+want.toPrecision(4));
          if (!good) ok = false;
        });
        var st = r.tr.querySelector(".state");
        st.textContent = ok ? "✓" : "✗"; st.className = "state n " + (ok ? "ok" : "bad");
        if (!ok) allOk = false;
      });
      var enough = rows.length >= (o.minRows || 1);
      var extra = o.extraCheck ? o.extraCheck(rows) : null;
      if (allOk && enough && !(extra && extra.error)) {
        msg.set("أحسنت! كل حساباتك صحيحة. " + (o.doneMsg || "") + (extra && extra.ok ? " " + extra.ok : ""), "ok");
        if (EE.markLabDone && LAB) EE.markLabDone(LAB);
      } else if (allOk && !enough) {
        msg.set("حساباتك صحيحة ✓. سجّل " + (o.minRows - rows.length) + " قراءة/قراءات إضافية على الأقل لإكمال التجربة.", "warn");
      } else if (allOk && extra && extra.error) {
        msg.set(extra.error, "warn");
      } else {
        msg.set(empty ? "أكمل كل الخانات الفارغة ثم تحقق مرة أخرى." : "توجد قيم غير صحيحة (باللون الأحمر). مرّر المؤشر أو راجع القانون وأعد المحاولة.", "bad");
      }
    }
    return { rows: function () { return rows; }, msg: msg };
  }

  var S = {};

  /* =========================================================
     lab-01 — using the multimeter (V / A / Ω) + colour code
     ========================================================= */
  S.multimeter = function (root) {
    var L = U.layout(root);
    var E = 9, Rn = 1000, Ra = actual("m1", Rn), RV_IN = 10e6;
    var mode = "V", conn = "par";
    var ck, meterSer, meterPar, probes, res;
    var power = U.toggle(L.panel, "تشغيل المصدر (9 V)", true);
    var f = h("div", { class: "field" }, '<span class="label">وظيفة الجهاز</span>'); L.panel.appendChild(f);
    U.seg(f, [{ v: "V", t: "جهد V" }, { v: "A", t: "تيار A" }, { v: "R", t: "مقاومة Ω" }], mode, function (v) { mode = v; draw(); });
    var g = h("div", { class: "field" }, '<span class="label">طريقة التوصيل</span>'); L.panel.appendChild(g);
    U.seg(g, [{ v: "par", t: "على التوازي مع R" }, { v: "ser", t: "على التوالي في الدائرة" }], conn, function (v) { conn = v; draw(); });
    var disp = lcd(L.panel, "شاشة الملتيميتر");
    var msg = U.msg(L.panel);
    power.on(update);

    function draw() {
      ck = fresh(L.stage, { w: 540, h: 300, ref: 0.009, label: "مصدر 9 فولت ومقاومة 1 كيلو أوم وملتيميتر" });
      ck.wire("M60 150 V50 H470 V240 H60 Z", "I");
      ck.battery(60, 150, { plus: "top", label: "9 V" });
      res = ck.resistor(270, 50, { label: "R = 1 kΩ" });
      if (conn === "ser") {
        meterSer = ck.meter(270, 240, mode === "R" ? "Ω" : mode, { r: 20 });
        meterPar = null;
      } else {
        meterPar = ck.meter(270, 145, mode === "R" ? "Ω" : mode, { r: 20 });
        probes = ck.group("");
        ck.raw("path", { d: "M230 52 Q225 110 252 140", class: "probe probe-red" }, probes);
        ck.raw("path", { d: "M310 52 Q315 110 288 140", class: "probe probe-black" }, probes);
        ck.node(230, 50); ck.node(310, 50);
      }
      update();
    }
    function update() {
      var on = power.get();
      var I = 0, read = null, unit = "", type = "", text = "";
      if (mode === "V" && conn === "par") {
        I = on ? E / Ra : 0; read = on ? E : 0; unit = "V";
        type = "ok"; text = "صحيح ✓: الفولتميتر يوصَل <b>على التوازي</b> مع العنصر. مقاومته الداخلية كبيرة جداً فلا يؤثر على الدائرة.";
      } else if (mode === "V" && conn === "ser") {
        I = on ? E / (Ra + RV_IN) : 0; read = on ? E * RV_IN / (Ra + RV_IN) : 0; unit = "V";
        type = "warn"; text = "توصيل خاطئ: الفولتميتر على التوالي يقرأ تقريباً جهد المصدر كاملاً، لكن مقاومته الداخلية الكبيرة (حوالي 10 MΩ) توقف التيار تقريباً (≈ " + si(I || E / (Ra + RV_IN), "A") + ")، فلا تعمل الدائرة.";
      } else if (mode === "A" && conn === "ser") {
        I = on ? E / Ra : 0; read = on ? I : 0; unit = "A";
        type = "ok"; text = "صحيح ✓: الأميتر يوصَل <b>على التوالي</b> ليمر فيه نفس تيار الدائرة. مقاومته الداخلية صغيرة جداً.";
      } else if (mode === "A" && conn === "par") {
        if (on) {
          I = 0; read = "FUSE"; type = "bad";
          text = "⚠ خطأ خطير: الأميتر على التوازي يعمل كـ<b>قصر</b> (مقاومته صغيرة جداً) فيمر تيار كبير يحرق مصهر الجهاز وقد يتلف المصدر. افصل فوراً، ووصّل الأميتر على التوالي.";
          if (meterPar) meterPar.querySelector("circle").style.stroke = "var(--bad)";
        } else { read = 0; unit = "A"; type = "warn"; text = "المصدر مفصول. لكن تذكّر: لا توصل الأميتر على التوازي أبداً."; }
      } else if (mode === "R") {
        if (on) { read = "Err"; type = "bad"; text = "⚠ لا تقس المقاومة والمصدر موصول! الأوميتر يستخدم بطاريته الداخلية، والجهد الخارجي يعطي قراءة خاطئة وقد يتلف الجهاز. <b>افصل المصدر أولاً.</b>"; }
        else if (conn === "par") { read = Ra; unit = "Ω"; type = "ok"; text = "صحيح ✓: المصدر مفصول والأوميتر على طرفي المقاومة. القيمة المقيسة <b>" + si(Ra, "Ω", 4) + "</b> ضمن سماحية ±5% من القيمة الاسمية 1 kΩ."; }
        else { read = "OL"; type = "warn"; text = "لقياس المقاومة ضع طرفي الأوميتر على طرفي المقاومة نفسها (توازي معها) بعد فصل المصدر. الشاشة تعرض OL لأن الدائرة مفتوحة."; }
      }
      if (typeof read === "number") { var m = meter(read, unit); disp.set(m.v, m.u); } else disp.set(read, "");
      msg.set(text, type);
      res.body.classList.toggle("hot", false);
      ck.setCurrents({ I: I });
    }
    draw();

    /* colour-code practice table */
    var box = document.querySelector("[data-readings]");
    if (!box) return;
    var cc = h("div", { class: "rcode" }); box.appendChild(cc);
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 420 110"); svg.setAttribute("role", "img");
    cc.appendChild(svg);
    var cur = null;
    function randomResistor() {
      var e12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
      var base = e12[Math.floor(Math.random() * e12.length)];
      var pow = 1 + Math.floor(Math.random() * 4); // ×10 .. ×10k
      var cols = C.COLORS;
      var d1 = cols[Math.floor(base / 10)], d2 = cols[base % 10], mul = cols[pow];
      var val = base * Math.pow(10, pow);
      return { bands: [d1, d2, mul, C.COLOR_BY_KEY.gold], value: val, measured: C.round(val * (1 + (Math.random() * 2 - 1) * 0.04), 0) };
    }
    function drawRes(r) {
      svg.innerHTML = '<path d="M10 55 H90 M330 55 H410" stroke="var(--wire)" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="90" y="25" width="240" height="60" rx="26" fill="#d8c3a0" stroke="#a98b5c" stroke-width="2"/>';
      var xs = [125, 160, 195, 285];
      r.bands.forEach(function (b, i) {
        var rc = document.createElementNS(NS, "rect");
        rc.setAttribute("x", xs[i]); rc.setAttribute("y", 25); rc.setAttribute("width", 16); rc.setAttribute("height", 60); rc.setAttribute("fill", b.hex);
        svg.appendChild(rc);
      });
      svg.setAttribute("aria-label", "مقاومة حلقاتها: " + r.bands.map(function (b) { return b.ar; }).join("، "));
    }
    var label = h("p", { class: "muted small" }); cc.appendChild(label);
    var next = h("button", { type: "button", class: "btn btn-sm" }, "مقاومة أخرى"); cc.appendChild(next);
    function newOne() { cur = randomResistor(); drawRes(cur); label.textContent = "الحلقات: " + cur.bands.map(function (b) { return b.ar; }).join(" – "); }
    next.addEventListener("click", newOne);
    newOne();
    Readings(box, {
      minRows: 3, maxRows: 8,
      hint: "اقرأ قيمة المقاومة الظاهرة من ألوانها، ثم اضغط «سجّل» لقياسها بالأوميتر، واكتب القيمة الاسمية بالأوم.",
      doneMsg: "قرأت ثلاث مقاومات على الأقل وتحققت أن القيم المقيسة ضمن السماحية.",
      capture: function () { var r = cur; newOne(); return { colors: r.bands.map(function (b) { return b.ar; }).join("، "), nominal: r.value, measured: r.measured }; },
      cols: [
        { key: "colors", label: "الحلقات" },
        { key: "measured", label: "قراءة الأوميتر", fmt: function (v) { return si(v, "Ω", 4); } },
        { key: "nom", label: "القيمة الاسمية", unitLabel: "Ω", input: true, expect: function (d) { return d.nominal; }, tol: 0.5 },
        { key: "err", label: "نسبة الخطأ", unitLabel: "%", input: true, expect: function (d) { return Math.abs(d.measured - d.nominal) / d.nominal * 100; }, abs: 0.3, tol: 10 }
      ]
    });
  };

  /* =========================================================
     lab-02 — Ohm's law: V/I readings + I–V plot + slope
     ========================================================= */
  S.ohm = function (root) {
    var L = U.layout(root);
    var ck = fresh(L.stage, { w: 540, h: 300, ref: 0.01, label: "مصدر قدرة متغير ومقاومة مع أميتر على التوالي وفولتميتر على التوازي" });
    ck.wire("M60 150 V50 H470 V240 H60 Z", "I");
    ck.battery(60, 150, { plus: "top", label: "V_S" });
    var res = ck.resistor(270, 50, { label: "R" });
    ck.meter(470, 145, "A", { r: 20 });
    ck.meter(270, 140, "V", { r: 20 });
    ck.raw("path", { d: "M230 52 Q225 105 251 132", class: "probe probe-red" });
    ck.raw("path", { d: "M310 52 Q315 105 289 132", class: "probe probe-black" });
    ck.node(230, 50); ck.node(310, 50);
    var v = U.slider(L.panel, { label: "جهد مصدر القدرة", min: 0, max: 12, step: 0.5, value: 2, cls: "v", fmt: F.V });
    var r = U.select(L.panel, { label: "المقاومة (القيمة الاسمية من كود الألوان)", value: 1000, options: rOpts([220, 470, 1000, 2200]) });
    var dv = lcd(L.panel, "الفولتميتر"), da = lcd(L.panel, "الأميتر");
    var warn = U.msg(L.panel);
    var box = h("div"); L.panel.appendChild(box);
    var pl = new Plot(box, { w: 340, h: 210, xMin: 0, xMax: 12, yMin: 0, yMax: 0.06, xLabel: "V (V)", yLabel: "I (mA)", yScale: 1000, xTicks: 6, label: "القراءات على منحنى التيار والجهد" });
    var pts = [];
    function cur() { var Rn = r.get(), Ra = actual("o" + Rn, Rn); return { V: v.get(), R: Ra, Rn: Rn, I: v.get() / Ra }; }
    function upd() {
      var s = cur();
      var mv = meter(s.V, "V"), ma = meter(s.I, "A");
      dv.set(mv.v, mv.u); da.set(ma.v, ma.u);
      res.lbl.setText("R = " + si(s.Rn, "Ω"));
      var P = s.V * s.I;
      if (P > 0.25) warn.set("⚠ القدرة " + si(P, "W") + " تتجاوز ¼ W المقننة. في المعمل الحقيقي لا ترفع الجهد فوق " + si(C.ratedLimits(0.25, s.Rn).Vmax, "V") + " لهذه المقاومة.", "warn");
      else warn.set("القدرة على المقاومة " + si(P, "W") + " (ضمن ¼ W).", "ok");
      var ymax = 12 / (s.Rn * 0.96) * 1.05;
      if (Math.abs(pl.yMax - ymax) > 1e-9) pl.setRange(0, 12, 0, ymax);
      pl.clear();
      pts.forEach(function (p) { if (p.Rn === s.Rn) pl.point(p.V, p.I, "pt", 5); });
      pl.point(s.V, s.I, "cur", 6);
      ck.setCurrents({ I: s.I }, 0.01);
    }
    v.on(upd); r.on(function () { upd(); });
    upd();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 4, maxRows: 10,
      hint: "غيّر الجهد (مثلاً 2، 4، 6، 8 V) وسجّل كل قراءة، ثم احسب R = V / I لكل صف بالأوم.",
      doneMsg: "تحققت من أن النسبة V/I ثابتة، وهذا هو قانون أوم.",
      capture: function () {
        var s = cur();
        if (s.V === 0) return { error: "اختر جهداً أكبر من الصفر قبل التسجيل." };
        pts.push(s); upd();
        return { V: s.V, I: s.I, R: s.R, Rn: s.Rn };
      },
      extraCheck: function (rows) {
        var Rs = rows.map(function (x) { return x.data.Rn; });
        var same = Rs.every(function (x) { return x === Rs[0]; });
        var Vs = rows.map(function (x) { return x.data.V; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
        if (!same) return { error: "استخدم مقاومة واحدة في كل صفوف الجدول (أو امسح الجدول وابدأ من جديد)." };
        if (Vs.length < 4) return { error: "سجّل قراءات عند أربعة جهود مختلفة على الأقل." };
        var Ra = rows[0].data.R;
        return { ok: "القيمة الفعلية ≈ " + si(Ra, "Ω", 4) + "، والاسمية " + si(rows[0].data.Rn, "Ω") + "، أي خطأ " + (Math.abs(Ra - rows[0].data.Rn) / rows[0].data.Rn * 100).toFixed(1) + "% ضمن السماحية ±5%." };
      },
      cols: [
        { key: "V", label: "V", fmt: function (x) { return si(x, "V"); } },
        { key: "I", label: "I", fmt: function (x) { return si(x, "A", 4); } },
        { key: "R", label: "R = V/I", unitLabel: "Ω", input: true, expect: function (d) { return d.V / d.I; }, tol: 1.5 }
      ]
    });
  };

  /* =========================================================
     lab-03 — series / parallel / mixed: measure R_eq
     ========================================================= */
  S.resistors = function (root) {
    var L = U.layout(root);
    var topo = "ser";
    var f = h("div", { class: "field" }, '<span class="label">طريقة التوصيل</span>'); L.panel.appendChild(f);
    U.seg(f, [{ v: "ser", t: "توالي" }, { v: "par", t: "توازي" }, { v: "mix", t: "مختلط" }], topo, function (v) { topo = v; draw(); });
    var a = U.select(L.panel, { label: "R₁", value: 1000, options: rOpts() });
    var b = U.select(L.panel, { label: "R₂", value: 2200, options: rOpts() });
    var c = U.select(L.panel, { label: "R₃", value: 3300, options: rOpts() });
    var power = U.toggle(L.panel, "تشغيل المصدر 10 V (لمشاهدة توزيع التيار)", false);
    var disp = lcd(L.panel, "الأوميتر بين الطرفين (المصدر مفصول)");
    var it = lcd(L.panel, "الأميتر (التيار الكلي)");
    var ck;
    function vals() {
      var n = [a.get(), b.get(), c.get()];
      var act = n.map(function (x, i) { return actual("r" + i, x); });
      var calc = function (R) { return topo === "ser" ? C.series(R) : topo === "par" ? C.parallel(R) : R[0] + C.par2(R[1], R[2]); };
      return { n: n, a: act, Rn: calc(n), Ra: calc(act) };
    }
    function draw() {
      ck = fresh(L.stage, { w: 560, h: 300, ref: 0.004, label: "توصيل ثلاث مقاومات" });
      ck.battery(50, 150, { plus: "top", label: "E" });
      if (topo === "ser") {
        ck.wire("M50 150 V50 H510 V250 H50 Z", "I");
        ck.resistor(170, 50, { label: "R₁" }); ck.resistor(330, 50, { label: "R₂" }); ck.resistor(510, 150, { vertical: true, label: "R₃", labelSide: "left" });
      } else if (topo === "par") {
        ck.wire("M50 150 V50 H230", "I");
        ck.wire("M230 50 V250", "I1"); ck.wire("M230 50 H370 V250 H230", "I2"); ck.wire("M370 50 H510 V250 H370", "I3");
        ck.wire("M230 250 H50 V150", "I");
        ck.resistor(230, 150, { vertical: true, label: "R₁", labelSide: "left" }); ck.resistor(370, 150, { vertical: true, label: "R₂", labelSide: "left" }); ck.resistor(510, 150, { vertical: true, label: "R₃", labelSide: "left" });
        ck.node(230, 50); ck.node(370, 50); ck.node(230, 250); ck.node(370, 250);
      } else {
        ck.wire("M50 150 V50 H370", "I");
        ck.wire("M370 50 V250", "I2"); ck.wire("M370 50 H510 V250 H370", "I3");
        ck.wire("M370 250 H50 V150", "I");
        ck.resistor(210, 50, { label: "R₁" }); ck.resistor(370, 150, { vertical: true, label: "R₂", labelSide: "left" }); ck.resistor(510, 150, { vertical: true, label: "R₃", labelSide: "left" });
        ck.node(370, 50); ck.node(370, 250);
      }
      ck.text(280, 285, topo === "ser" ? "R_T = R₁ + R₂ + R₃" : topo === "par" ? "1/R_T = 1/R₁ + 1/R₂ + 1/R₃" : "R_T = R₁ + (R₂ ∥ R₃)", "r");
      upd();
    }
    function upd() {
      var x = vals(), on = power.get(), E = 10;
      var m = meter(x.Ra, "Ω");
      if (on) disp.set("Err", ""); else disp.set(m.v, m.u);
      var IT = on ? E / x.Ra : 0, mi = meter(IT, "A"); it.set(mi.v, mi.u);
      var cur = { I: IT };
      if (topo === "par") { cur.I1 = on ? E / x.a[0] : 0; cur.I2 = on ? E / x.a[1] : 0; cur.I3 = on ? E / x.a[2] : 0; }
      if (topo === "mix") { var Vp = IT * C.par2(x.a[1], x.a[2]); cur.I2 = Vp / x.a[1]; cur.I3 = Vp / x.a[2]; }
      ck.setCurrents(cur, 0.004);
    }
    [a, b, c].forEach(function (s) { s.on(upd); }); power.on(upd);
    draw();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 3, maxRows: 9,
      hint: "لكل طريقة توصيل: احسب R_T من القيم الاسمية واكتبها، ثم قارنها بقراءة الأوميتر. سجّل التوالي والتوازي والمختلط.",
      doneMsg: "حسبت المقاومة المكافئة للطرق الثلاث وقارنتها بالقياس.",
      capture: function () {
        if (power.get()) return { error: "افصل المصدر أولاً: الأوميتر لا يُستخدم في دائرة موصولة بالمصدر." };
        var x = vals();
        return { topo: topo, n: x.n, Rn: x.Rn, Ra: x.Ra };
      },
      extraCheck: function (rows) {
        var t = {}; rows.forEach(function (r) { t[r.data.topo] = 1; });
        return t.ser && t.par && t.mix ? null : { error: "سجّل قراءة واحدة على الأقل لكل من: التوالي والتوازي والمختلط." };
      },
      cols: [
        { key: "topo", label: "التوصيل", fmt: function (v) { return v === "ser" ? "توالي" : v === "par" ? "توازي" : "مختلط"; } },
        { key: "n", label: "R₁، R₂، R₃", fmt: function (v) { return v.map(function (x) { return si(x, "Ω"); }).join("، "); } },
        { key: "Ra", label: "قراءة الأوميتر", fmt: function (v) { return si(v, "Ω", 4); } },
        { key: "rt", label: "R_T المحسوبة", unitLabel: "Ω", input: true, expect: function (d) { return d.Rn; }, tol: 1 }
      ]
    });
  };

  /* =========================================================
     lab-04 — Kirchhoff: measure branch currents and voltages
     ========================================================= */
  S.kirchhoff = function (root) {
    var L = U.layout(root);
    var ck = fresh(L.stage, { w: 600, h: 310, ref: 0.006, label: "دائرة مختلطة مع أميترات في كل فرع" });
    ck.wire("M60 155 V50 H420", "IT");
    ck.wire("M420 50 V260", "I2");
    ck.wire("M420 50 H550 V260 H420", "I3");
    ck.wire("M420 260 H60 V155", "IT");
    ck.battery(60, 155, { plus: "top", label: "E" });
    var r1 = ck.resistor(170, 50, { label: "R₁" });
    var r2 = ck.resistor(420, 175, { vertical: true, label: "R₂", labelSide: "left" });
    var r3 = ck.resistor(550, 175, { vertical: true, label: "R₃", labelSide: "left" });
    ck.meter(300, 50, "A", { r: 16 }); ck.meter(420, 100, "A", { r: 16 }); ck.meter(550, 100, "A", { r: 16 });
    ck.node(420, 50); ck.node(420, 260);
    var tIT = ck.text(300, 85, "", "i"), tI2 = ck.text(400, 105, "", "i", "end"), tI3 = ck.text(575, 105, "", "i", "start");
    var tV1 = ck.text(170, 95, "", "v"), tV2 = ck.text(470, 240, "", "v");
    var e = U.slider(L.panel, { label: "جهد المصدر E", min: 1, max: 15, step: 0.5, value: 12, cls: "v", fmt: F.V });
    var a = U.select(L.panel, { label: "R₁", value: 1000, options: rOpts() });
    var b = U.select(L.panel, { label: "R₂", value: 2200, options: rOpts() });
    var c = U.select(L.panel, { label: "R₃", value: 4700, options: rOpts() });
    var ro = U.readouts(L.panel, [{ key: "IT", label: "A₁: I_T", cls: "i" }, { key: "I2", label: "A₂: I₂", cls: "i" }, { key: "I3", label: "A₃: I₃", cls: "i" }, { key: "V1", label: "V₁ على R₁", cls: "v" }, { key: "V2", label: "V على R₂∥R₃", cls: "v" }]);
    function st() {
      var A = [a.get(), b.get(), c.get()].map(function (x, i) { return actual("k" + i, x); });
      var x = C.mixed(e.get(), A[0], A[1], A[2]); x.E = e.get(); return x;
    }
    function upd() {
      var x = st();
      ro.set("IT", si(x.IT, "A", 4)); ro.set("I2", si(x.I2, "A", 4)); ro.set("I3", si(x.I3, "A", 4)); ro.set("V1", si(x.V1, "V", 4)); ro.set("V2", si(x.Vp, "V", 4));
      tIT.setText(si(x.IT, "A")); tI2.setText(si(x.I2, "A")); tI3.setText(si(x.I3, "A")); tV1.setText("V₁ = " + si(x.V1, "V")); tV2.setText(si(x.Vp, "V"));
      r1.lbl.setText("R₁ " + si(a.get(), "Ω")); r2.lbl.setText("R₂ " + si(b.get(), "Ω")); r3.lbl.setText("R₃ " + si(c.get(), "Ω"));
      ck.setCurrents({ IT: x.IT, I2: x.I2, I3: x.I3 }, 0.006);
    }
    [e, a, b, c].forEach(function (s) { s.on(upd); }); upd();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 3, maxRows: 10,
      hint: "سجّل القراءات عند ثلاث حالات مختلفة (غيّر E أو المقاومات)، ثم احسب I₂ + I₃ بالملّي أمبير و V₁ + V₂ بالفولت.",
      doneMsg: "تحققت من KCL (I₂ + I₃ = I_T) ومن KVL (V₁ + V₂ = E).",
      capture: function () { var x = st(); return x; },
      cols: [
        { key: "E", label: "E", fmt: function (v) { return si(v, "V"); } },
        { key: "IT", label: "I_T", fmt: function (v) { return si(v, "A", 4); } },
        { key: "I2", label: "I₂", fmt: function (v) { return si(v, "A", 4); } },
        { key: "I3", label: "I₃", fmt: function (v) { return si(v, "A", 4); } },
        { key: "kcl", label: "I₂ + I₃", unitLabel: "mA", input: true, scale: 1e-3, expect: function (d) { return d.I2 + d.I3; }, tol: 1.5 },
        { key: "V1", label: "V₁", fmt: function (v) { return si(v, "V", 4); } },
        { key: "Vp", label: "V₂", fmt: function (v) { return si(v, "V", 4); } },
        { key: "kvl", label: "V₁ + V₂", unitLabel: "V", input: true, expect: function (d) { return d.V1 + d.Vp; }, tol: 1.5 }
      ]
    });
  };

  /* =========================================================
     lab-05 — power: P = VI, rating, burnt resistor
     ========================================================= */
  S.power = function (root) {
    var L = U.layout(root);
    var burnt = false;
    var ck = fresh(L.stage, { w: 540, h: 300, ref: 0.02, label: "مصدر قدرة ومقاومة ربع واط مع أميتر وفولتميتر" });
    ck.wire("M60 150 V50 H470 V240 H60 Z", "I");
    ck.battery(60, 150, { plus: "top", label: "V_S" });
    var res = ck.resistor(270, 50, { label: "R", len: 70, thick: 26 });
    ck.meter(470, 145, "A", { r: 20 });
    var smoke = ck.text(270, 110, "", "p");
    var v = U.slider(L.panel, { label: "جهد مصدر القدرة", min: 0, max: 15, step: 0.5, value: 3, cls: "v", fmt: F.V });
    var r = U.select(L.panel, { label: "المقاومة (¼ W)", value: 470, options: rOpts([100, 220, 470, 1000]) });
    var dv = lcd(L.panel, "الفولتميتر"), da = lcd(L.panel, "الأميتر");
    var ro = U.readouts(L.panel, [{ key: "P", label: "القدرة الفعلية", cls: "p" }, { key: "pct", label: "من القدرة المقننة" }]);
    var msg = U.msg(L.panel);
    var fix = h("button", { type: "button", class: "btn btn-sm", hidden: "" }, "استبدل المقاومة المحترقة"); L.panel.appendChild(fix);
    fix.addEventListener("click", function () { burnt = false; fix.hidden = true; res.body.style.fill = ""; upd(); });
    function st() { var Rn = r.get(), Ra = actual("p" + Rn, Rn); var V = v.get(); var I = burnt ? 0 : V / Ra; return { V: V, I: I, R: Ra, Rn: Rn, P: V * I }; }
    function upd() {
      var s = st(), ratio = s.P / 0.25;
      if (!burnt && ratio > 2) { burnt = true; s = st(); }
      var mv = meter(s.V, "V"), ma = meter(s.I, "A");
      dv.set(mv.v, mv.u); da.set(ma.v, ma.u);
      ro.set("P", si(s.P, "W")); ro.set("pct", burnt ? "—" : Math.round(ratio * 100) + "%");
      res.lbl.setText("R = " + si(s.Rn, "Ω") + " ¼W");
      if (burnt) {
        res.body.style.fill = "#1f1f1f"; res.body.classList.remove("hot"); smoke.setText("احترقت! (دائرة مفتوحة)");
        msg.set("🔥 احترقت المقاومة لأن قدرتها تجاوزت ضعف القدرة المقننة. أصبحت دائرة مفتوحة والتيار صفر. خفّض الجهد ثم استبدلها.", "bad");
        fix.hidden = false;
      } else {
        res.body.style.fill = "color-mix(in srgb, var(--bad) " + Math.min(70, ratio * 55).toFixed(0) + "%, var(--surface))";
        res.body.classList.toggle("hot", ratio > 1);
        smoke.setText(ratio > 1 ? "ساخنة جداً!" : "");
        msg.set(ratio > 1 ? "⚠ تجاوزت القدرة المقننة: المقاومة تسخن بشدة. خفّض الجهد." : "ضمن الحد الآمن. أقصى جهد لهذه المقاومة ≈ " + si(C.ratedLimits(0.25, s.Rn).Vmax, "V") + ".", ratio > 1 ? "warn" : "ok");
      }
      ck.setCurrents({ I: s.I }, 0.02);
    }
    v.on(upd); r.on(function () { burnt = false; fix.hidden = true; upd(); }); upd();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 4, maxRows: 10,
      hint: "سجّل 4 قراءات على الأقل (ضمن الحد الآمن)، واحسب القدرة P = V × I بالملّي واط، و I²R بالملّي واط للتحقق.",
      doneMsg: "تحققت أن P = VI = I²R، وتعلمت حساب حدود المقاومة.",
      capture: function () { var s = st(); if (burnt) return { error: "المقاومة محترقة! استبدلها أولاً." }; if (s.V === 0) return { error: "ارفع الجهد أولاً." }; return s; },
      cols: [
        { key: "Rn", label: "R", fmt: function (v) { return si(v, "Ω"); } },
        { key: "V", label: "V", fmt: function (v) { return si(v, "V"); } },
        { key: "I", label: "I", fmt: function (v) { return si(v, "A", 4); } },
        { key: "pvi", label: "P = VI", unitLabel: "mW", input: true, scale: 1e-3, expect: function (d) { return d.V * d.I; }, tol: 1.5 },
        { key: "pir", label: "P = I²R", unitLabel: "mW", input: true, scale: 1e-3, expect: function (d) { return d.I * d.I * d.R; }, tol: 6 }
      ]
    });
  };

  /* =========================================================
     lab-06 — voltage and current dividers
     ========================================================= */
  S.divider = function (root) {
    var L = U.layout(root);
    var mode = "v", ck;
    var f = h("div", { class: "field" }, '<span class="label">نوع المقسّم</span>'); L.panel.appendChild(f);
    U.seg(f, [{ v: "v", t: "مقسّم جهد" }, { v: "i", t: "مقسّم تيار" }], mode, function (v) { mode = v; draw(); });
    var e = U.slider(L.panel, { label: "جهد المصدر", min: 1, max: 12, step: 0.5, value: 12, cls: "v", fmt: F.V });
    var a = U.select(L.panel, { label: "R₁", value: 1000, options: rOpts() });
    var b = U.select(L.panel, { label: "R₂", value: 2200, options: rOpts() });
    var load = U.toggle(L.panel, "حِمل R_L = 2.2 kΩ على الخرج (مقسّم الجهد)", false);
    var d1 = lcd(L.panel, "القياس 1"), d2 = lcd(L.panel, "القياس 2");
    var RL = 2200;
    function st() {
      var R1 = actual("d1", a.get()), R2 = actual("d2", b.get()), E = e.get();
      if (mode === "v") {
        var on = load.get(), Rb = on ? C.par2(R2, RL) : R2, Vout = E * Rb / (R1 + Rb);
        return { mode: "v", E: E, R1: R1, R2: R2, n1: a.get(), n2: b.get(), Vout: Vout, load: on, I: (E - Vout) / R1, I2: Vout / R2, IL: on ? Vout / RL : 0 };
      }
      var IT = E / C.par2(R1, R2);
      return { mode: "i", E: E, R1: R1, R2: R2, n1: a.get(), n2: b.get(), IT: IT, I1: E / R1, I2: E / R2 };
    }
    function draw() {
      ck = fresh(L.stage, { w: 560, h: 300, ref: 0.006, label: mode === "v" ? "مقسم جهد من مقاومتين" : "مقسم تيار من فرعين على التوازي" });
      ck.battery(60, 150, { plus: "top", label: "E" });
      if (mode === "v") {
        ck.wire("M60 150 V40 H300 V150", "I"); ck.wire("M300 150 V260", "I2"); ck.wire("M300 150 H460 V260 H300", "IL"); ck.wire("M300 260 H60 V150", "I");
        ck.resistor(300, 90, { vertical: true, label: "R₁", labelSide: "left" }); ck.resistor(300, 205, { vertical: true, label: "R₂", labelSide: "left" });
        ck.resistor(460, 205, { vertical: true, label: "R_L", labelSide: "right" });
        ck.node(300, 150); ck.meter(380, 205, "V", { r: 16 });
        ck.raw("path", { d: "M300 150 Q360 150 372 192", class: "probe probe-red" }); ck.raw("path", { d: "M300 260 Q360 260 372 218", class: "probe probe-black" });
      } else {
        ck.wire("M60 150 V40 H300", "I"); ck.wire("M300 40 V260", "I1"); ck.wire("M300 40 H460 V260 H300", "I2"); ck.wire("M300 260 H60 V150", "I");
        ck.resistor(300, 160, { vertical: true, label: "R₁", labelSide: "left" }); ck.resistor(460, 160, { vertical: true, label: "R₂", labelSide: "left" });
        ck.meter(180, 40, "A", { r: 15 }); ck.meter(300, 95, "A", { r: 15 }); ck.meter(460, 95, "A", { r: 15 });
        ck.node(300, 40); ck.node(300, 260);
      }
      upd();
    }
    function upd() {
      var s = st();
      load.el.style.display = mode === "v" ? "" : "none";
      if (mode === "v") {
        var m1 = meter(s.Vout, "V"), m2 = meter(s.I, "A"); d1.set(m1.v, m1.u); d2.set(m2.v, m2.u);
        d1.el.querySelector(".label").textContent = "الفولتميتر على الخرج"; d2.el.querySelector(".label").textContent = "تيار المصدر";
        ck.svg.querySelectorAll(".wire")[2].classList.toggle("dim", !s.load);
        ck.setCurrents({ I: s.I, I2: s.I2, IL: s.IL }, 0.006);
      } else {
        var n1 = meter(s.I1, "A"), n2 = meter(s.I2, "A"); d1.set(n1.v, n1.u); d2.set(n2.v, n2.u);
        d1.el.querySelector(".label").textContent = "أميتر فرع R₁ (I₁)"; d2.el.querySelector(".label").textContent = "أميتر فرع R₂ (I₂) — والكلي " + si(s.IT, "A", 4);
        ck.setCurrents({ I: s.IT, I1: s.I1, I2: s.I2 }, 0.006);
      }
    }
    e.on(upd); a.on(upd); b.on(upd); load.on(upd);
    draw();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 3, maxRows: 10,
      hint: "مقسّم الجهد: احسب V_out من القاعدة بالقيم المقيسة. مقسّم التيار: احسب I₁ من I_T. سجّل حالة لكل نوع على الأقل، وحالة بالحِمل.",
      doneMsg: "طبّقت قاعدتي المقسّمين ولاحظت أثر التحميل.",
      capture: function () { return st(); },
      extraCheck: function (rows) {
        var hv = rows.some(function (r) { return r.data.mode === "v"; }), hi = rows.some(function (r) { return r.data.mode === "i"; }), hl = rows.some(function (r) { return r.data.load; });
        return hv && hi && hl ? null : { error: "سجّل: مقسّم جهد بدون حِمل، ومقسّم جهد مع حِمل، ومقسّم تيار." };
      },
      cols: [
        { key: "mode", label: "النوع", fmt: function (v, d) { return v === "v" ? "جهد" + (d.load ? " + حِمل" : "") : "تيار"; } },
        { key: "E", label: "E", fmt: function (v) { return si(v, "V"); } },
        { key: "R1", label: "R₁ (مقيسة)", fmt: function (v) { return si(v, "Ω", 4); } },
        { key: "R2", label: "R₂ (مقيسة)", fmt: function (v) { return si(v, "Ω", 4); } },
        { key: "meas", label: "القراءة", fmt: function (v, d) { return d.mode === "v" ? "V_out = " + si(d.Vout, "V", 4) : "I_T = " + si(d.IT, "A", 4); } },
        { key: "calc", label: "V_out أو I₁ المحسوبة", unitLabel: "V أو mA", input: true,
          expect: function (d) { return d.mode === "v" ? d.Vout : d.IT * d.R2 / (d.R1 + d.R2) * 1000; }, tol: 1.5 }
      ]
    });
  };

  /* =========================================================
     lab-07 — two sources: superposition
     ========================================================= */
  S.superposition = function (root) {
    var L = U.layout(root);
    var ck = fresh(L.stage, { w: 560, h: 290, ref: 0.006, label: "دائرة بمصدرين يمكن إطفاء كل منهما" });
    ck.wire("M270 240 H60 V40 H270", "I1");
    ck.wire("M270 40 V240", "I3");
    ck.wire("M270 40 H490 V240 H270", "I2");
    var b1 = ck.battery(60, 140, { plus: "top", label: "E₁" });
    var b2 = ck.battery(490, 140, { plus: "top", label: "E₂", labelSide: "right" });
    ck.resistor(165, 40, { label: "R₁ 1 kΩ" }); ck.resistor(385, 40, { label: "R₂ 2.2 kΩ" });
    ck.resistor(270, 150, { vertical: true, label: "R₃ 1 kΩ" });
    ck.meter(270, 85, "A", { r: 15 });
    ck.node(270, 40); ck.node(270, 240); ck.text(285, 30, "A", "", "start");
    var short1 = ck.raw("line", { x1: 60, y1: 112, x2: 60, y2: 168, class: "short-x", style: "display:none" });
    var short2 = ck.raw("line", { x1: 490, y1: 112, x2: 490, y2: 168, class: "short-x", style: "display:none" });
    var t1 = ck.text(165, 80, "", "i"), t2 = ck.text(385, 80, "", "i"), t3 = ck.text(255, 205, "", "i", "end");
    var e1 = U.slider(L.panel, { label: "E₁", min: 0, max: 15, step: 0.5, value: 12, cls: "v", fmt: F.V });
    var e2 = U.slider(L.panel, { label: "E₂", min: 0, max: 15, step: 0.5, value: 3, cls: "v", fmt: F.V });
    var on1 = U.toggle(L.panel, "E₁ فعّال (عند الإطفاء يُستبدل بقصر)", true);
    var on2 = U.toggle(L.panel, "E₂ فعّال (عند الإطفاء يُستبدل بقصر)", true);
    var ro = U.readouts(L.panel, [{ key: "I3", label: "أميتر R₃ (للأسفل)", cls: "i" }, { key: "VA", label: "جهد العقدة A", cls: "v" }, { key: "I1", label: "I₁ (من E₁ نحو A)", cls: "i" }, { key: "I2", label: "I₂ (من A نحو E₂)", cls: "i" }]);
    var R = { R1: actual("s1", 1000), R2: actual("s2", 2200), R3: actual("s3", 1000) };
    function st() {
      var x = C.twoSource(e1.get(), R.R1, e2.get(), R.R2, R.R3, on1.get(), on2.get());
      x.cfg = on1.get() && on2.get() ? "both" : on1.get() ? "e1" : on2.get() ? "e2" : "none";
      x.E1 = e1.get(); x.E2 = e2.get();
      return x;
    }
    function upd() {
      var x = st();
      ro.set("I3", si(x.I3, "A", 4)); ro.set("VA", si(x.VA, "V", 4)); ro.set("I1", si(x.I1, "A", 4)); ro.set("I2", si(x.I2, "A", 4));
      t1.setText(si(x.I1, "A")); t2.setText(si(x.I2, "A")); t3.setText(si(x.I3, "A"));
      short1.style.display = on1.get() ? "none" : ""; short2.style.display = on2.get() ? "none" : "";
      b1.style.opacity = on1.get() ? 1 : 0.25; b2.style.opacity = on2.get() ? 1 : 0.25;
      ck.setCurrents({ I1: x.I1, I2: x.I2, I3: x.I3 }, 0.006);
    }
    [e1, e2].forEach(function (s) { s.on(upd); }); on1.on(upd); on2.on(upd); upd();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 3, maxRows: 3,
      hint: "بنفس قيم E₁ وE₂: سجّل I₃ مع E₁ وحده، ثم مع E₂ وحده، ثم مع المصدرين معاً. اكتب في الصف الأخير مجموع القراءتين الأوليين بالملّي أمبير.",
      doneMsg: "تحققت من نظرية التراكب: تأثير المصدرين معاً = مجموع تأثير كل منهما منفرداً.",
      capture: function () {
        var x = st();
        if (x.cfg === "none") return { error: "شغّل مصدراً واحداً على الأقل." };
        return x;
      },
      extraCheck: function (rows) {
        var cfgs = rows.map(function (r) { return r.data.cfg; });
        if (cfgs.join(",") !== "e1,e2,both") return { error: "رتّب التسجيل: E₁ وحده، ثم E₂ وحده، ثم المصدران معاً (امسح الجدول وأعد إذا لزم)." };
        var d = rows.map(function (r) { return r.data; });
        if (d[0].E1 !== d[2].E1 || d[1].E2 !== d[2].E2) return { error: "استخدم نفس قيم E₁ وE₂ في كل الصفوف." };
        return { ok: "I₃′ + I₃″ = " + si(d[0].I3 + d[1].I3, "A", 4) + " = I₃ = " + si(d[2].I3, "A", 4) + " ✓" };
      },
      cols: [
        { key: "cfg", label: "الحالة", fmt: function (v) { return v === "e1" ? "E₁ وحده" : v === "e2" ? "E₂ وحده" : "المصدران"; } },
        { key: "I3", label: "قراءة I₃", fmt: function (v) { return si(v, "A", 4); } },
        { key: "sum", label: "I₃ (للصف 3: مجموع الصفين 1 و2)", unitLabel: "mA", input: true, scale: 1e-3,
          expect: function (d) { return d.I3; }, tol: 1.5 }
      ]
    });
  };

  /* =========================================================
     lab-08 — Thevenin, Norton, maximum power transfer
     ========================================================= */
  S.thevenin = function (root) {
    var L = U.layout(root);
    var mode = "load";
    var ck = fresh(L.stage, { w: 560, h: 290, ref: 0.006, label: "مصدر مع مقاومتين وطرفان a و b يوصل بهما حمل" });
    ck.wire("M60 145 V40 H300", "I");
    ck.wire("M300 40 V250", "I2");
    var loadW = ck.wire("M300 40 H470 V250 H300", "IL");
    ck.wire("M300 250 H60 V145", "I");
    ck.battery(60, 145, { plus: "top", label: "E = 12 V" });
    var r1 = ck.resistor(180, 40, { label: "R₁" });
    var r2 = ck.resistor(300, 145, { vertical: true, label: "R₂", labelSide: "left" });
    ck.terminal(390, 40); ck.terminal(390, 250); ck.text(390, 26, "a"); ck.text(390, 278, "b");
    var rl = ck.resistor(470, 145, { vertical: true, label: "R_L", labelSide: "left" });
    var shortL = ck.raw("line", { x1: 470, y1: 110, x2: 470, y2: 180, class: "comp-line", style: "display:none;stroke:var(--i);stroke-width:4" });
    ck.node(300, 40); ck.node(300, 250);
    var f = h("div", { class: "field" }, '<span class="label">ما الموصول بين a و b؟</span>'); L.panel.appendChild(f);
    U.seg(f, [{ v: "open", t: "مفتوح (V_oc)" }, { v: "short", t: "قصر (I_sc)" }, { v: "load", t: "حِمل R_L" }], mode, function (v) { mode = v; upd(); });
    var a = U.select(L.panel, { label: "R₁", value: 1000, options: rOpts([470, 1000, 2200]) });
    var b = U.select(L.panel, { label: "R₂", value: 1000, options: rOpts([470, 1000, 2200]) });
    var rL = U.slider(L.panel, { label: "مقاومة الحِمل R_L", min: 100, max: 2000, step: 50, value: 500, cls: "r", fmt: F.R });
    var dv = lcd(L.panel, "فولتميتر بين a و b"), da = lcd(L.panel, "أميتر الحِمل");
    var box = h("div"); L.panel.appendChild(box);
    var pl = new Plot(box, { w: 340, h: 200, xMin: 0, xMax: 2000, yMin: 0, yMax: 0.04, xLabel: "R_L (Ω)", yLabel: "P (mW)", yScale: 1000, xTicks: 4, label: "قدرة الحمل المقيسة مقابل مقاومته" });
    var pts = [];
    var E = 12;
    function st() {
      var R1 = actual("t1", a.get()), R2 = actual("t2", b.get());
      var th = C.theveninDivider(E, R1, R2), RL = rL.get();
      var out = { R1: R1, R2: R2, th: th, RL: RL, mode: mode };
      if (mode === "open") { out.V = th.Vth; out.IL = 0; }
      else if (mode === "short") { out.V = 0; out.IL = th.Isc; }
      else { var ld = C.loadOnThevenin(th.Vth, th.Rth, RL); out.V = ld.V; out.IL = ld.I; out.P = ld.P; }
      out.I = mode === "short" ? E / R1 : (E - out.V) / R1;
      out.I2 = out.V / R2;
      return out;
    }
    function upd() {
      var s = st();
      var mv = meter(s.V, "V"), mi = meter(s.IL, "A"); dv.set(mv.v, mv.u); da.set(mi.v, mi.u);
      r1.lbl.setText("R₁ " + si(a.get(), "Ω")); r2.lbl.setText("R₂ " + si(b.get(), "Ω")); rl.lbl.setText(mode === "short" ? "قصر" : "R_L " + si(s.RL, "Ω"));
      rl.style.display = mode === "load" ? "" : "none"; shortL.style.display = mode === "short" ? "" : "none";
      loadW.classList.toggle("dim", mode === "open");
      rL.el.style.opacity = mode === "load" ? 1 : 0.5;
      var pmax = C.maxPower(s.th.Vth, s.th.Rth);
      if (Math.abs(pl.yMax - pmax * 1.3) > 1e-9) pl.setRange(0, 2000, 0, pmax * 1.3);
      pl.clear();
      pts.forEach(function (p) { if (p.key === a.get() + "-" + b.get()) pl.point(p.RL, p.P, "pt", 5); });
      if (mode === "load") pl.point(s.RL, s.P, "cur", 6);
      ck.setCurrents({ I: s.I, I2: s.I2, IL: s.IL }, 0.006);
    }
    a.on(function () { upd(); }); b.on(function () { upd(); }); rL.on(upd); upd();
    Readings(document.querySelector("[data-readings]") || L.panel, {
      minRows: 5, maxRows: 14,
      hint: "في وضع «حِمل R_L» سجّل 5 قيم على الأقل لـ R_L (منها قيمة تساوي R_Th تقريباً)، واحسب P = V × I بالملّي واط.",
      doneMsg: "رسمت منحنى القدرة ولاحظت أن القمة عند R_L = R_Th.",
      capture: function () {
        var s = st();
        if (s.mode !== "load") return { error: "اختر وضع «حِمل R_L» لتسجيل نقاط منحنى القدرة. (استخدم وضعي المفتوح والقصر لقياس V_Th و I_N.)" };
        pts.push({ RL: s.RL, P: s.P, key: a.get() + "-" + b.get() }); upd();
        return { RL: s.RL, V: s.V, I: s.IL, Rth: s.th.Rth };
      },
      extraCheck: function (rows) {
        var Rth = rows[0].data.Rth;
        var near = rows.some(function (r) { return Math.abs(r.data.RL - Rth) / Rth < 0.12; });
        var best = rows.reduce(function (m, r) { return r.data.V * r.data.I > m.data.V * m.data.I ? r : m; }, rows[0]);
        if (!near) return { error: "سجّل قراءة عند R_L قريبة من R_Th (≈ " + si(Rth, "Ω") + ")." };
        return { ok: "أكبر قدرة في جدولك عند R_L = " + si(best.data.RL, "Ω") + "، و R_Th = V_oc / I_sc ≈ " + si(Rth, "Ω", 4) + "." };
      },
      cols: [
        { key: "RL", label: "R_L", fmt: function (v) { return si(v, "Ω"); } },
        { key: "V", label: "V_L", fmt: function (v) { return si(v, "V", 4); } },
        { key: "I", label: "I_L", fmt: function (v) { return si(v, "A", 4); } },
        { key: "p", label: "P = V × I", unitLabel: "mW", input: true, scale: 1e-3, expect: function (d) { return d.V * d.I; }, tol: 1.5 }
      ]
    });
    // Thevenin values check
    var thBox = document.querySelector("[data-thevenin-check]");
    if (thBox) {
      thBox.innerHTML = '<div class="grid cols-3"><div class="field"><label>V_Th = V_oc (V)</label><input type="number" step="any" data-k="vth"></div>' +
        '<div class="field"><label>I_N = I_sc (mA)</label><input type="number" step="any" data-k="in"></div>' +
        '<div class="field"><label>R_Th = V_oc / I_sc (Ω)</label><input type="number" step="any" data-k="rth"></div></div>' +
        '<button type="button" class="btn btn-primary" data-go>تحقق من مكافئ ثفنن ونورتن</button>';
      thBox.innerHTML = U.sub(thBox.innerHTML);
      var m = U.msg(thBox);
      thBox.querySelector("[data-go]").addEventListener("click", function () {
        var s = st(), th = s.th;
        var vals = { vth: parseNum(thBox.querySelector('[data-k="vth"]').value), "in": parseNum(thBox.querySelector('[data-k="in"]').value), rth: parseNum(thBox.querySelector('[data-k="rth"]').value) };
        var ok1 = C.close(vals.vth, th.Vth, 2), ok2 = C.close(vals["in"], th.IN * 1000, 2), ok3 = C.close(vals.rth, th.Rth, 2.5);
        [["vth", ok1], ["in", ok2], ["rth", ok3]].forEach(function (p) { thBox.querySelector('[data-k="' + p[0] + '"]').style.borderColor = p[1] ? "var(--ok)" : "var(--bad)"; });
        if (ok1 && ok2 && ok3) m.set("✓ مكافئ ثفنن: " + si(th.Vth, "V", 4) + " على التوالي مع " + si(th.Rth, "Ω", 4) + "، ومكافئ نورتن: " + si(th.IN, "A", 4) + " على التوازي مع نفس المقاومة.", "ok");
        else m.set("قِس V_oc في وضع «مفتوح» و I_sc في وضع «قصر» بنفس قيم R₁ وR₂، ثم احسب R_Th = V_oc / I_sc.", "bad");
      });
    }
  };

  /* ---------- boot ---------- */
  document.querySelectorAll("[data-sim]").forEach(function (el) {
    var fn = S[el.getAttribute("data-sim")];
    if (!fn) return;
    try {
      fn(el);
      // static wiring diagram = snapshot of the sim schematic without moving charges
      var dg = document.querySelector("[data-diagram]");
      var svg = el.querySelector("svg.ckt");
      if (dg && svg) {
        var copy = svg.cloneNode(true);
        var dots = copy.querySelector(".dots"); if (dots) dots.innerHTML = "";
        copy.querySelectorAll(".wire.live").forEach(function (w) { w.classList.remove("live"); });
        copy.setAttribute("aria-label", "مخطط التوصيل: " + (svg.getAttribute("aria-label") || ""));
        dg.appendChild(copy);
      }
    } catch (e) {
      el.textContent = "تعذّر تشغيل المحاكاة في هذا المتصفح.";
      if (window.console) console.error(e);
    }
  });
})();
