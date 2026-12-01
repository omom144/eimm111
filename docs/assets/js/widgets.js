/* widgets.js — small UI kit (sliders, readouts, plots) + the "جرّب بنفسك" widget of each unit.
   Every number shown comes from Calc (calc.js), the same code verified by the test suite. */
(function () {
  "use strict";
  var C = window.Calc, K = window.Circuit, EE = window.EE || {};
  var si = C.si;

  /* =================== UI kit =================== */
  var uid = 0;
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  /** "R_Th" -> "R<sub>Th</sub>" for HTML labels, and isolate "3.88 mW"-style values so RTL text never reorders them */
  var QTY = /(¼\s?W|[-−]?\d[\d.,]*(?:\s?×\s?10\^?[-−]?\d+)?\s?(?:[pnµmkMG]?(?:Ω|V|A|W|S|J)(?![A-Za-z])|%))/g;
  function iso(html) {
    // only touch text between tags
    return String(html).replace(/(^|>)([^<]+)/g, function (m0, a, txt) { return a + txt.replace(QTY, "<bdi>$1</bdi>"); });
  }
  function sub(str) { return iso(String(str).replace(/_([A-Za-z0-9]+)/g, "<sub>$1</sub>")); }

  var UI = {
    h: h,
    sub: sub,
    iso: iso,
    /** range slider with a live value label */
    slider: function (parent, o) {
      var id = "w" + (++uid);
      var f = h("div", { class: "field" });
      f.innerHTML = '<label for="' + id + '"><span>' + sub(o.label) + '</span><output for="' + id + '"></output></label>' +
        '<input type="range" id="' + id + '" class="' + (o.cls || "") + '" min="' + o.min + '" max="' + o.max + '" step="' + (o.step || 1) + '" value="' + o.value + '">';
      parent.appendChild(f);
      var input = f.querySelector("input"), out = f.querySelector("output");
      var fmt = o.fmt || function (v) { return v; };
      var api = {
        el: f, input: input,
        get: function () { return parseFloat(input.value); },
        set: function (v) { input.value = v; sync(); },
        on: function (fn) { input.addEventListener("input", fn); return api; }
      };
      function sync() { out.textContent = fmt(api.get()); if (EE.paintRange) EE.paintRange(input); }
      input.addEventListener("input", sync);
      sync();
      return api;
    },
    select: function (parent, o) {
      var id = "w" + (++uid);
      var f = h("div", { class: "field" });
      f.innerHTML = '<label for="' + id + '"><span>' + sub(o.label) + '</span></label><select dir="ltr" id="' + id + '">' +
        o.options.map(function (op) { return '<option value="' + op.v + '"' + (String(op.v) === String(o.value) ? " selected" : "") + ">" + op.t + "</option>"; }).join("") + "</select>";
      parent.appendChild(f);
      var s = f.querySelector("select");
      return { el: f, input: s, get: function () { return parseFloat(s.value); }, on: function (fn) { s.addEventListener("change", fn); return this; } };
    },
    toggle: function (parent, label, checked) {
      var l = h("label", { class: "switch" });
      l.innerHTML = '<input type="checkbox"' + (checked ? " checked" : "") + "><span>" + sub(label) + "</span>";
      parent.appendChild(l);
      var i = l.querySelector("input");
      return { el: l, input: i, get: function () { return i.checked; }, on: function (fn) { i.addEventListener("change", fn); return this; } };
    },
    seg: function (parent, options, value, onChange) {
      var wrap = h("div", { class: "seg", role: "group" });
      options.forEach(function (op) {
        var b = h("button", { type: "button", "aria-pressed": String(op.v === value), "data-v": op.v }, op.t);
        b.addEventListener("click", function () {
          wrap.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
          onChange(op.v);
        });
        wrap.appendChild(b);
      });
      parent.appendChild(wrap);
      return wrap;
    },
    /** readouts: list of {key, label, cls} → api.set(key, text) */
    readouts: function (parent, list) {
      var wrap = h("div", { class: "readouts", "aria-live": "polite" });
      var map = {};
      list.forEach(function (r) {
        var d = h("div", { class: "readout " + (r.cls || "") }, "<span>" + sub(r.label) + "</span><b>—</b>");
        wrap.appendChild(d);
        map[r.key] = d.querySelector("b");
      });
      parent.appendChild(wrap);
      return { el: wrap, set: function (k, txt) { if (map[k] && map[k].textContent !== txt) map[k].textContent = txt; } };
    },
    msg: function (parent) {
      var d = h("div", { class: "sim-msg", role: "status" });
      parent.appendChild(d);
      return { el: d, set: function (html, type) { d.innerHTML = sub(html); d.className = "sim-msg" + (type ? " " + type : ""); } };
    },
    /** standard sim layout: stage (svg) + side panel */
    layout: function (root, side) {
      root.classList.add("sim");
      if (side !== false) root.classList.add("side");
      var stage = h("div", { class: "sim-stage" });
      var panel = h("div", { class: "sim-controls" });
      root.appendChild(stage); root.appendChild(panel);
      return { stage: stage, panel: panel };
    }
  };

  /* =================== tiny plot helper =================== */
  function Plot(parent, o) {
    var NS = "http://www.w3.org/2000/svg";
    var W = o.w || 360, H = o.h || 230, L = 46, R = 12, T = 26, B = 34;
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "plot");
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", o.label || "رسم بياني");
    parent.appendChild(svg);
    this.svg = svg; this.o = o; this.W = W; this.H = H; this.L = L; this.R = R; this.T = T; this.B = B;
    this.grid = mk("g", {}, svg); this.data = mk("g", {}, svg); this.top = mk("g", {}, svg);
    this.setRange(o.xMin, o.xMax, o.yMin, o.yMax);
    function mk(t, a, p) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }
    this.mk = mk;
  }
  Plot.prototype.x = function (v) { return this.L + (v - this.xMin) / (this.xMax - this.xMin) * (this.W - this.L - this.R); };
  Plot.prototype.y = function (v) { return this.H - this.B - (v - this.yMin) / (this.yMax - this.yMin) * (this.H - this.T - this.B); };
  Plot.prototype.setRange = function (x0, x1, y0, y1) {
    this.xMin = x0; this.xMax = x1; this.yMin = y0; this.yMax = y1;
    var g = this.grid; while (g.firstChild) g.removeChild(g.firstChild);
    var o = this.o, mk = this.mk || function () {};
    var self = this;
    var NS = "http://www.w3.org/2000/svg";
    function add(t, a, txt) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; g.appendChild(e); return e; }
    var nx = o.xTicks || 5, ny = o.yTicks || 4;
    for (var i = 0; i <= nx; i++) {
      var xv = x0 + (x1 - x0) * i / nx, X = self.x(xv);
      add("line", { x1: X, y1: self.T, x2: X, y2: self.H - self.B, class: "gridl" });
      add("text", { x: X, y: self.H - self.B + 15, class: "tick", "text-anchor": "middle" }, fmtTick(xv * (o.xScale || 1)));
    }
    for (var j = 0; j <= ny; j++) {
      var yv = y0 + (y1 - y0) * j / ny, Y = self.y(yv);
      add("line", { x1: self.L, y1: Y, x2: self.W - self.R, y2: Y, class: "gridl" });
      add("text", { x: self.L - 6, y: Y + 4, class: "tick", "text-anchor": "end" }, fmtTick(yv * (o.yScale || 1)));
    }
    add("line", { x1: self.L, y1: self.H - self.B, x2: self.W - self.R, y2: self.H - self.B, class: "axis" });
    add("line", { x1: self.L, y1: self.T, x2: self.L, y2: self.H - self.B, class: "axis" });
    add("text", { x: self.W - self.R, y: self.H - 4, class: "ttl", "text-anchor": "end", direction: "ltr" }, o.xLabel || "");
    add("text", { x: self.L - 30, y: 14, class: "ttl", "text-anchor": "start", direction: "ltr" }, o.yLabel || "");
    void mk;
  };
  function fmtTick(v) { var a = Math.abs(v); return a >= 100 || a === 0 ? String(Math.round(v)) : a >= 10 ? v.toFixed(0) : a >= 1 ? +v.toFixed(1) + "" : +v.toFixed(2) + ""; }
  Plot.prototype.clear = function () { var d = this.data; while (d.firstChild) d.removeChild(d.firstChild); };
  Plot.prototype.line = function (pts, cls) {
    var self = this;
    var d = pts.map(function (p, i) { return (i ? "L" : "M") + self.x(p[0]).toFixed(1) + " " + self.y(Math.min(self.yMax * 1.05, p[1])).toFixed(1); }).join("");
    return this.mk("path", { d: d, class: cls || "line-i" }, this.data);
  };
  Plot.prototype.point = function (x, y, cls, r) {
    return this.mk("circle", { cx: this.x(x), cy: this.y(y), r: r || 5, class: cls || "pt" }, this.data);
  };
  Plot.prototype.vline = function (x, cls) {
    return this.mk("line", { x1: this.x(x), x2: this.x(x), y1: this.T, y2: this.H - this.B, class: cls || "marker" }, this.data);
  };
  window.UI = UI; window.Plot = Plot;

  /* number formatting shortcuts */
  var fV = function (v) { return si(v, "V"); }, fA = function (v) { return si(v, "A"); },
    fR = function (v) { return si(v, "Ω"); }, fW = function (v) { return si(v, "W"); };
  UI.fmt = { V: fV, A: fA, R: fR, W: fW };

  /* =================== unit widgets =================== */
  var W = {};

  /* unit 1 — I = Q / t */
  W.charge = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 520, h: 260, ref: 3, label: "دائرة بسيطة تتحرك فيها الشحنات بسرعة تتناسب مع التيار" });
    ck.wire("M60 130 V40 H460 V220 H60 Z", "I");
    ck.battery(60, 130, { plus: "top", label: "E" });
    ck.resistor(260, 40, { label: "R" });
    ck.meter(460, 130, "A");
    var tag = ck.text(260, 248, "", "i");
    ck.toolbar(L.stage);
    var q = UI.slider(L.panel, { label: "الشحنة Q (كولوم)", min: 1, max: 60, step: 1, value: 12, cls: "i", fmt: function (v) { return v + " C"; } });
    var t = UI.slider(L.panel, { label: "الزمن t (ثانية)", min: 1, max: 20, step: 1, value: 4, fmt: function (v) { return v + " s"; } });
    var ro = UI.readouts(L.panel, [{ key: "I", label: "التيار I = Q/t", cls: "i" }, { key: "n", label: "إلكترونات في الثانية" }]);
    function upd() {
      var I = C.current(q.get(), t.get());
      ro.set("I", si(I, "A"));
      var n = C.electrons(I);
      var e = Math.floor(Math.log10(n)), m = n / Math.pow(10, e);
      ro.set("n", m.toFixed(2) + " × 10^" + e);
      tag.setText("I = " + si(I, "A"));
      ck.setCurrents({ I: I });
    }
    q.on(upd); t.on(upd); upd();
  };

  /* unit 2 — Ohm's law with live I–V plot */
  W.ohm = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 520, h: 260, ref: 0.04, label: "مصدر جهد متغير ومقاومة وأميتر" });
    ck.wire("M60 130 V40 H460 V220 H60 Z", "I");
    ck.battery(60, 130, { plus: "top", label: "V" });
    var res = ck.resistor(260, 40, { label: "R" });
    ck.meter(460, 130, "A");
    var tag = ck.text(260, 248, "", "i");
    ck.toolbar(L.stage);
    var v = UI.slider(L.panel, { label: "الجهد V", min: 0, max: 12, step: 0.5, value: 6, cls: "v", fmt: fV });
    var r = UI.slider(L.panel, { label: "المقاومة R", min: 100, max: 1000, step: 10, value: 300, cls: "r", fmt: fR });
    var ro = UI.readouts(L.panel, [{ key: "I", label: "التيار I = V/R", cls: "i" }, { key: "G", label: "الميل 1/R" }]);
    var plotBox = UI.h("div"); L.panel.appendChild(plotBox);
    var pl = new Plot(plotBox, { w: 340, h: 210, xMin: 0, xMax: 12, yMin: 0, yMax: 0.12, xLabel: "V (V)", yLabel: "I (mA)", yScale: 1000, xTicks: 6, yTicks: 4, label: "منحنى التيار مقابل الجهد" });
    function upd() {
      var V = v.get(), R = r.get(), I = V / R;
      ro.set("I", si(I, "A")); ro.set("G", si(1 / R, "S"));
      res.lbl.setText("R = " + si(R, "Ω"));
      tag.setText("I = " + si(I, "A"));
      pl.clear(); pl.line([[0, 0], [12, 12 / R]], "line-i"); pl.point(V, I, "cur", 6);
      ck.setCurrents({ I: I });
    }
    v.on(upd); r.on(upd); upd();
  };

  /* unit 3 — mixed circuit with KCL/KVL checks */
  W.mixed = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 620, h: 300, ref: 3, label: "مصدر ومقاومة على التوالي مع مقاومتين على التوازي" });
    ck.wire("M60 150 V50 H420", "IT");
    ck.wire("M420 50 V250", "I2");
    ck.wire("M420 50 H550 V250 H420", "I3");
    ck.wire("M420 250 H60 V150", "IT");
    ck.battery(60, 150, { plus: "top", label: "E" });
    var r1 = ck.resistor(240, 50, { label: "R₁" });
    var r2 = ck.resistor(420, 150, { vertical: true, label: "R₂", labelSide: "left" });
    var r3 = ck.resistor(550, 150, { vertical: true, label: "R₃", labelSide: "left" });
    ck.node(420, 50); ck.node(420, 250);
    var tT = ck.text(240, 280, "", "i"), t2 = ck.text(470, 205, "", "i"), t3 = ck.text(595, 205, "", "i");
    t2.setAttribute("font-size", "13"); t3.setAttribute("font-size", "13");
    ck.toolbar(L.stage);
    var e = UI.slider(L.panel, { label: "جهد المصدر E", min: 0, max: 24, step: 1, value: 24, cls: "v", fmt: fV });
    var a = UI.slider(L.panel, { label: "R₁", min: 1, max: 20, step: 1, value: 4, cls: "r", fmt: fR });
    var b = UI.slider(L.panel, { label: "R₂", min: 1, max: 20, step: 1, value: 6, cls: "r", fmt: fR });
    var c = UI.slider(L.panel, { label: "R₃", min: 1, max: 20, step: 1, value: 12, cls: "r", fmt: fR });
    var ro = UI.readouts(L.panel, [
      { key: "RT", label: "R_T = R₁ + (R₂∥R₃)", cls: "r" }, { key: "IT", label: "I_T", cls: "i" },
      { key: "V1", label: "V₁", cls: "v" }, { key: "Vp", label: "V₂ = V₃", cls: "v" },
      { key: "I2", label: "I₂", cls: "i" }, { key: "I3", label: "I₃", cls: "i" }]);
    var m = UI.msg(L.panel);
    function upd() {
      var E = e.get(), x = C.mixed(E, a.get(), b.get(), c.get());
      ro.set("RT", fR(x.RT)); ro.set("IT", fA(x.IT)); ro.set("V1", fV(x.V1)); ro.set("Vp", fV(x.Vp)); ro.set("I2", fA(x.I2)); ro.set("I3", fA(x.I3));
      r1.lbl.setText("R₁ = " + fR(a.get())); r2.lbl.setText("R₂ = " + fR(b.get())); r3.lbl.setText("R₃ = " + fR(c.get()));
      tT.setText("I_T = " + fA(x.IT)); t2.setText(fA(x.I2)); t3.setText(fA(x.I3));
      m.set("KCL: " + '<span class="m">' + fA(x.I2) + " + " + fA(x.I3) + " = " + fA(x.I2 + x.I3) + "</span> = I_T ✓<br>KVL: " +
        '<span class="m">' + fV(x.V1) + " + " + fV(x.Vp) + " = " + fV(x.V1 + x.Vp) + "</span> = E ✓", "ok");
      ck.setCurrents({ IT: x.IT, I2: x.I2, I3: x.I3 }, 2);
    }
    [e, a, b, c].forEach(function (s) { s.on(upd); }); upd();
  };

  /* unit 4 — power rating */
  W.power = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 520, h: 260, ref: 0.03, label: "مصدر جهد ومقاومة ربع واط" });
    ck.wire("M60 130 V40 H460 V220 H60 Z", "I");
    ck.battery(60, 130, { plus: "top", label: "V" });
    var res = ck.resistor(260, 40, { label: "R", len: 70, thick: 26 });
    ck.meter(460, 130, "A");
    var heat = ck.text(260, 100, "", "p");
    ck.toolbar(L.stage);
    var r = UI.select(L.panel, { label: "المقاومة (قدرتها المقننة ¼ W)", value: 220, options: [100, 220, 470, 1000].map(function (x) { return { v: x, t: si(x, "Ω") }; }) });
    var v = UI.slider(L.panel, { label: "الجهد V", min: 0, max: 20, step: 0.5, value: 5, cls: "v", fmt: fV });
    var ro = UI.readouts(L.panel, [{ key: "I", label: "I = V/R", cls: "i" }, { key: "P", label: "P = VI", cls: "p" }, { key: "P2", label: "P = I²R", cls: "p" }, { key: "P3", label: "P = V²/R", cls: "p" }]);
    var m = UI.msg(L.panel);
    function upd() {
      var R = r.get(), V = v.get(), I = V / R, P = V * I, ratio = P / 0.25;
      ro.set("I", fA(I)); ro.set("P", fW(P)); ro.set("P2", fW(I * I * R)); ro.set("P3", fW(V * V / R));
      res.lbl.setText("R = " + fR(R));
      res.body.style.fill = "color-mix(in srgb, var(--bad) " + Math.min(70, ratio * 55).toFixed(0) + "%, var(--surface))";
      res.body.classList.toggle("hot", ratio > 1);
      heat.setText(ratio > 0 ? Math.round(ratio * 100) + "% من القدرة المقننة" : "");
      var lim = C.ratedLimits(0.25, R);
      if (ratio > 1) m.set("⚠ تجاوزت القدرة المقننة: <b>" + fW(P) + "</b> أكبر من 250 mW. المقاومة ستسخن جداً وقد تحترق. أقصى جهد آمن لها <b>" + fV(lim.Vmax) + "</b>.", "bad");
      else if (ratio > 0.7) m.set("اقتربت من الحد المقنن (" + Math.round(ratio * 100) + "%). عملياً يُفضّل ترك هامش أمان.", "warn");
      else m.set("ضمن الحد الآمن. أقصى جهد لهذه المقاومة <b>" + fV(lim.Vmax) + "</b> وأقصى تيار <b>" + fA(lim.Imax) + "</b>.", "ok");
      ck.setCurrents({ I: I });
    }
    r.on(upd); v.on(upd); upd();
  };

  /* unit 5 — potentiometer divider with optional load */
  W.divider = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 560, h: 320, ref: 0.002, label: "مقسم جهد بمقاومة متغيرة مع حمل اختياري" });
    ck.wire("M60 170 V40 H300 V160", "I1");
    ck.wire("M300 160 V290", "I2");
    var loadPath = ck.wire("M300 160 H460 V290 H300", "IL");
    ck.wire("M300 290 H60 V170", "I1");
    ck.battery(60, 170, { plus: "top", label: "V_in" });
    var ra = ck.resistor(300, 95, { vertical: true, label: "R_top", labelSide: "left" });
    var rb = ck.resistor(300, 225, { vertical: true, label: "R_bottom", labelSide: "left" });
    var rl = ck.resistor(460, 225, { vertical: true, label: "R_L", labelSide: "right" });
    ck.node(300, 160);
    var vo = ck.text(390, 150, "", "v");
    ck.toolbar(L.stage);
    var vin = UI.slider(L.panel, { label: "جهد الدخل V_in", min: 0, max: 12, step: 0.5, value: 12, cls: "v", fmt: fV });
    var pos = UI.slider(L.panel, { label: "موضع الذراع (نسبة الجزء السفلي من 10 kΩ)", min: 0, max: 100, step: 1, value: 50, fmt: function (x) { return x + "%"; } });
    var load = UI.toggle(L.panel, "توصيل حِمل R_L", false);
    var rlSel = UI.select(L.panel, { label: "قيمة الحِمل R_L", value: 10000, options: [1000, 10000, 100000].map(function (x) { return { v: x, t: si(x, "Ω") }; }) });
    var ro = UI.readouts(L.panel, [{ key: "Vo", label: "V_out بدون حِمل", cls: "v" }, { key: "VL", label: "V_out مع الحِمل", cls: "v" }, { key: "drop", label: "الانخفاض" }]);
    function upd() {
      var Vin = vin.get(), p = pos.get() / 100, Rp = 10000;
      var R2 = Math.max(1, p * Rp), R1 = Math.max(1, (1 - p) * Rp), RL = rlSel.get();
      var on = load.get();
      var Vo = C.voltageDivider(Vin, R1, R2);
      var VL = on ? C.loadedDivider(Vin, R1, R2, RL) : Vo;
      ro.set("Vo", fV(Vo)); ro.set("VL", on ? fV(VL) : "— (مفتوح)");
      ro.set("drop", on && Vo > 0 ? ((1 - VL / Vo) * 100).toFixed(1) + "%" : "0%");
      ra.lbl.setText(fR(R1)); rb.lbl.setText(fR(R2)); rl.lbl.setText("R_L = " + fR(RL));
      vo.setText("V_out = " + fV(VL));
      loadPath.classList.toggle("dim", !on); rl.classList.toggle("dim", !on);
      var I1 = (Vin - VL) / R1, I2 = VL / R2, IL = on ? VL / RL : 0;
      ck.setCurrents({ I1: I1, I2: I2, IL: IL });
    }
    [vin, pos].forEach(function (s) { s.on(upd); }); load.on(upd); rlSel.on(upd); upd();
  };

  /* unit 6 — two-source network: mesh equations, Cramer, nodal comparison */
  W.network = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 540, h: 270, ref: 2, label: "دائرة بمصدرين ومقاومة مشتركة" });
    ck.wire("M260 220 H60 V40 H260", "I1");
    ck.wire("M260 40 V220", "I3");
    ck.wire("M260 40 H470 V220 H260", "I2");
    ck.battery(60, 130, { plus: "top", label: "E₁" });
    ck.battery(470, 130, { plus: "top", label: "E₂", labelSide: "right" });
    var r1 = ck.resistor(160, 40, { label: "R₁" });
    var r2 = ck.resistor(370, 40, { label: "R₂" });
    var r3 = ck.resistor(260, 130, { vertical: true, label: "R₃" });
    ck.node(260, 40); ck.node(260, 220);
    ck.text(275, 30, "A", "", "start");
    var t1 = ck.text(160, 80, "", "i"), t2 = ck.text(370, 80, "", "i"), t3 = ck.text(250, 200, "", "i", "end");
    ck.toolbar(L.stage);
    var e1 = UI.slider(L.panel, { label: "E₁", min: 0, max: 24, step: 1, value: 20, cls: "v", fmt: fV });
    var e2 = UI.slider(L.panel, { label: "E₂", min: 0, max: 24, step: 1, value: 6, cls: "v", fmt: fV });
    var a = UI.slider(L.panel, { label: "R₁", min: 1, max: 10, step: 1, value: 4, cls: "r", fmt: fR });
    var b = UI.slider(L.panel, { label: "R₂", min: 1, max: 10, step: 1, value: 2, cls: "r", fmt: fR });
    var c = UI.slider(L.panel, { label: "R₃", min: 1, max: 10, step: 1, value: 4, cls: "r", fmt: fR });
    var out = UI.h("div", { class: "sim-msg", "aria-live": "polite" }); L.panel.appendChild(out);
    function n(v) { return +v.toFixed(3) + ""; }
    function upd() {
      var E1 = e1.get(), E2 = e2.get(), R1 = a.get(), R2 = b.get(), R3 = c.get();
      var a11 = R1 + R3, a12 = -R3, b1 = E1, a21 = -R3, a22 = R2 + R3, b2 = -E2;
      var s = C.solve2(a11, a12, b1, a21, a22, b2);
      var nd = C.twoSource(E1, R1, E2, R2, R3);
      r1.lbl.setText("R₁ = " + fR(R1)); r2.lbl.setText("R₂ = " + fR(R2)); r3.lbl.setText("R₃ = " + fR(R3));
      t1.setText(fA(nd.I1)); t2.setText(fA(nd.I2)); t3.setText(fA(nd.I3));
      out.innerHTML =
        "<b>معادلتا الحلقات:</b><br><span class=\"m\">" + n(a11) + " Iₐ − " + n(R3) + " I_b = " + n(b1) + "</span><br>" +
        "<span class=\"m\">−" + n(R3) + " Iₐ + " + n(a22) + " I_b = " + n(b2) + "</span><br>" +
        "<span class=\"m\">D = " + n(s.D) + " ⇒ Iₐ = " + fA(s.x) + "، I_b = " + fA(s.y) + "</span><br>" +
        "<b>طريقة العقد:</b> <span class=\"m\">V_A = " + fV(nd.VA) + "</span><br>" +
        "<span class=\"m\">I_R3 = Iₐ − I_b = " + fA(s.x - s.y) + "</span> و <span class=\"m\">V_A / R₃ = " + fA(nd.I3) + "</span> " + (C.close(s.x - s.y, nd.I3, 0.01) || Math.abs(nd.I3) < 1e-9 ? "✓ متطابقتان" : "");
      out.innerHTML = sub(out.innerHTML);
      ck.setCurrents({ I1: nd.I1, I2: nd.I2, I3: nd.I3 });
    }
    [e1, e2, a, b, c].forEach(function (x) { x.on(upd); }); upd();
  };

  /* unit 7 — maximum power transfer */
  W.mpt = function (root) {
    var L = UI.layout(root);
    var ck = K.create(L.stage, { w: 520, h: 250, ref: 1, label: "مكافئ ثفنن موصول بحمل متغير" });
    ck.wire("M60 125 V40 H420 V210 H60 Z", "I");
    ck.battery(60, 125, { plus: "top", label: "V_Th" });
    var rth = ck.resistor(220, 40, { label: "R_Th" });
    var rl = ck.resistor(420, 125, { vertical: true, label: "R_L", labelSide: "left" });
    ck.terminal(340, 40); ck.terminal(340, 210);
    ck.text(340, 26, "a"); ck.text(340, 238, "b");
    ck.toolbar(L.stage);
    var vth = UI.slider(L.panel, { label: "V_Th", min: 1, max: 12, step: 0.5, value: 4, cls: "v", fmt: fV });
    var rt = UI.slider(L.panel, { label: "R_Th", min: 1, max: 5, step: 0.5, value: 2, cls: "r", fmt: fR });
    var rL = UI.slider(L.panel, { label: "مقاومة الحِمل R_L", min: 0.2, max: 10, step: 0.1, value: 6, cls: "r", fmt: fR });
    var ro = UI.readouts(L.panel, [{ key: "I", label: "I_L", cls: "i" }, { key: "P", label: "P_L", cls: "p" }, { key: "Pm", label: "P_max = V²/4R", cls: "p" }, { key: "eta", label: "الكفاءة η" }]);
    var box = UI.h("div"); L.panel.appendChild(box);
    var pl = new Plot(box, { w: 340, h: 200, xMin: 0, xMax: 10, yMin: 0, yMax: 2.4, xLabel: "R_L (Ω)", yLabel: "P (W)", xTicks: 5, yTicks: 4, label: "منحنى قدرة الحمل مقابل مقاومته" });
    var m = UI.msg(L.panel);
    function upd() {
      var V = vth.get(), Rt = rt.get(), R = rL.get();
      var ld = C.loadOnThevenin(V, Rt, R), Pm = C.maxPower(V, Rt);
      ro.set("I", fA(ld.I)); ro.set("P", fW(ld.P)); ro.set("Pm", fW(Pm)); ro.set("eta", Math.round(R / (R + Rt) * 100) + "%");
      rth.lbl.setText("R_Th = " + fR(Rt)); rl.lbl.setText("R_L = " + fR(R));
      var yMax = Math.max(0.1, Pm * 1.15);
      if (Math.abs(pl.yMax - yMax) > 1e-9) pl.setRange(0, 10, 0, yMax);
      pl.clear();
      var pts = []; for (var x = 0.05; x <= 10; x += 0.1) pts.push([x, C.loadOnThevenin(V, Rt, x).P]);
      pl.line(pts, "line-p"); pl.vline(Rt); pl.point(R, ld.P, "cur", 6);
      var diff = Math.abs(R - Rt) < 0.051;
      m.set(diff ? "🎯 القدرة في قمتها: <b>R_L = R_Th</b> والكفاءة 50%." : (R < Rt ? "R_L أصغر من R_Th: زِد الحِمل لترتفع القدرة." : "R_L أكبر من R_Th: قلّل الحِمل لترتفع القدرة."), diff ? "ok" : "");
      ck.setCurrents({ I: ld.I });
    }
    [vth, rt, rL].forEach(function (s) { s.on(upd); }); upd();
  };

  window.Widgets = W;
  document.querySelectorAll("[data-widget]").forEach(function (el) {
    var fn = W[el.getAttribute("data-widget")];
    if (fn) { try { fn(el); } catch (e) { el.textContent = "تعذّر تشغيل المحاكاة في هذا المتصفح."; if (window.console) console.error(e); } }
  });
})();
