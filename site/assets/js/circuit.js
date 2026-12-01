/* circuit.js — draws IEC-style schematics in SVG and animates current flow with anime.js.
   Charges move along each wire path (anime.svg.createMotionPath); their speed is proportional
   to the branch current and their direction follows its sign. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var A = window.anime || null;
  var reduced = function () { return window.EE && window.EE.reduced(); };

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function Circuit(container, opts) {
    opts = opts || {};
    this.w = opts.w || 640; this.h = opts.h || 360;
    this.svg = el("svg", { viewBox: "0 0 " + this.w + " " + this.h, class: "ckt", role: "img", "aria-label": opts.label || "مخطط دائرة كهربائية" });
    if (opts.desc) { var t = el("title", null, this.svg); t.textContent = opts.desc; }
    this.gWires = el("g", { class: "wires" }, this.svg);
    this.gDots = el("g", { class: "dots" }, this.svg);
    this.gComps = el("g", { class: "comps" }, this.svg);
    this.gLabels = el("g", { class: "labels" }, this.svg);
    container.appendChild(this.svg);
    this.flows = {};       // key -> [{path, dots, anims}]
    this.currents = {};
    this.ref = opts.ref || 0.01;
    this.playing = true;
    this.visible = true;
    this.electrons = false;
    var self = this;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        self.visible = entries[0].isIntersecting;
        self._apply();
      }, { threshold: 0.05 }).observe(this.svg);
    }
  }

  var P = Circuit.prototype;

  /* ---------- primitives ---------- */
  P.wire = function (d, key, cls) {
    var p = el("path", { d: d, class: "wire" + (cls ? " " + cls : "") }, this.gWires);
    if (key) this._addFlow(key, p);
    return p;
  };
  P.mask = function (x, y, w, h) {
    // hides the wire between plates of a source
    return el("rect", { x: x, y: y, width: w, height: h, fill: "var(--bg-2)" }, this.gComps);
  };
  P.text = function (x, y, str, cls, anchor) {
    var t = el("text", { x: x, y: y, class: "lbl" + (cls ? " " + cls : ""), "text-anchor": anchor || "middle", direction: "ltr" }, this.gLabels);
    setText(t, str);
    return t;
  };

  /** writes "R_Th = 2 Ω" as R with a subscript "Th"; works for later updates via el.setText */
  function setText(t, str) {
    str = String(str);
    if (t._txt === str) return;
    t._txt = str;
    while (t.firstChild) t.removeChild(t.firstChild);
    var parts = str.split(/(_[A-Za-z0-9]+)/);
    var lowered = false;
    parts.forEach(function (p) {
      if (!p) return;
      var sp = document.createElementNS(NS, "tspan");
      if (p.charAt(0) === "_") { sp.textContent = p.slice(1); sp.setAttribute("dy", "4"); sp.setAttribute("font-size", "0.72em"); lowered = true; }
      else { sp.textContent = p; if (lowered) { sp.setAttribute("dy", "-4"); lowered = false; } }
      t.appendChild(sp);
    });
    t.setText = function (v) { setText(t, v); };
  }
  P.node = function (x, y) { return el("circle", { cx: x, cy: y, r: 4.5, class: "node" }, this.gComps); };
  P.terminal = function (x, y) { return el("circle", { cx: x, cy: y, r: 6, class: "comp", style: "fill:var(--surface)" }, this.gComps); };

  /** IEC resistor: rectangle. vertical=true for a vertical branch. */
  P.resistor = function (x, y, o) {
    o = o || {};
    var L = o.len || 58, W = o.thick || 22;
    var g = el("g", { class: "resistor", id: o.id }, this.gComps);
    var r = o.vertical
      ? el("rect", { x: x - W / 2, y: y - L / 2, width: W, height: L, rx: 2, class: "res" }, g)
      : el("rect", { x: x - L / 2, y: y - W / 2, width: L, height: W, rx: 2, class: "res" }, g);
    g.body = r;
    if (o.label) {
      if (o.vertical) {
        g.lbl = this.text(x + (o.labelSide === "left" ? -W / 2 - 8 : W / 2 + 8), y - 3, o.label, "r", o.labelSide === "left" ? "end" : "start");
        if (o.value) g.val = this.text(x + (o.labelSide === "left" ? -W / 2 - 8 : W / 2 + 8), y + 15, o.value, "sm", o.labelSide === "left" ? "end" : "start");
      } else {
        g.lbl = this.text(x, y - W / 2 - 9, o.label, "r");
        if (o.value) g.val = this.text(x, y + W / 2 + 18, o.value, "sm");
      }
    }
    return g;
  };

  /** DC source (cell symbol): long plate = +, short thick plate = −. plus: "top"|"bottom"|"left"|"right" */
  P.battery = function (x, y, o) {
    o = o || {};
    var g = el("g", { class: "battery", id: o.id }, this.gComps);
    var gap = 6, Lp = 34, Sp = 18;
    var plus = o.plus || "top";
    if (plus === "top" || plus === "bottom") {
      this.mask(x - 20, y - gap - 1, 40, gap * 2 + 2);
      var yl = plus === "top" ? y - gap : y + gap, ys = plus === "top" ? y + gap : y - gap;
      el("line", { x1: x - Lp / 2, y1: yl, x2: x + Lp / 2, y2: yl, class: "src-long" }, g);
      el("line", { x1: x - Sp / 2, y1: ys, x2: x + Sp / 2, y2: ys, class: "src-short" }, g);
      this.text(x + Lp / 2 + 4, yl + (plus === "top" ? -2 : 12), "+", "v", "start");
      if (o.label) {
        var side = o.labelSide === "right" ? 1 : -1;
        g.lbl = this.text(x + side * (Lp / 2 + 10), y + 5, o.label, "v", side > 0 ? "start" : "end");
      }
    } else {
      this.mask(x - gap - 1, y - 20, gap * 2 + 2, 40);
      var xl = plus === "left" ? x - gap : x + gap, xs = plus === "left" ? x + gap : x - gap;
      el("line", { x1: xl, y1: y - Lp / 2, x2: xl, y2: y + Lp / 2, class: "src-long" }, g);
      el("line", { x1: xs, y1: y - Sp / 2, x2: xs, y2: y + Sp / 2, class: "src-short" }, g);
      this.text(xl + (plus === "left" ? -8 : 8), y - Lp / 2 - 2, "+", "v");
      if (o.label) g.lbl = this.text(x, y - Lp / 2 - 12, o.label, "v");
    }
    return g;
  };

  /** circle meter with a letter: "A", "V", "Ω" */
  P.meter = function (x, y, letter, o) {
    o = o || {};
    var g = el("g", { class: "meter-g", id: o.id }, this.gComps);
    el("circle", { cx: x, cy: y, r: o.r || 17, class: "meter" }, g);
    var t = el("text", { x: x, y: y + 5.5, "text-anchor": "middle", class: "meter-txt" }, g);
    t.textContent = letter;
    if (o.reading) g.reading = this.text(x, y + (o.r || 17) + 17, "", "sm");
    return g;
  };

  /** IEC signal lamp: circle with a cross, plus a glow disk behind it */
  P.lamp = function (x, y, o) {
    o = o || {};
    var g = el("g", { class: "lamp", id: o.id }, this.gComps);
    var glow = el("circle", { cx: x, cy: y, r: 30, class: "lamp-glow" }, g);
    el("circle", { cx: x, cy: y, r: 17, class: "lamp-body" }, g);
    var k = 12;
    el("path", { d: "M" + (x - k) + " " + (y - k) + "L" + (x + k) + " " + (y + k) + "M" + (x + k) + " " + (y - k) + "L" + (x - k) + " " + (y + k), class: "comp-line" }, g);
    g.glow = glow;
    g.setLevel = function (v) { glow.style.opacity = Math.max(0, Math.min(1, v)).toFixed(3); };
    return g;
  };

  /** simple switch between (x1,y) and (x2,y) — horizontal */
  P.switchH = function (x1, x2, y, closed, o) {
    o = o || {};
    var g = el("g", { class: "switch-g", id: o.id }, this.gComps);
    this.mask(x1 + 3, y - 30, x2 - x1 - 6, 34);
    el("circle", { cx: x1, cy: y, r: 4, class: "node" }, g);
    el("circle", { cx: x2, cy: y, r: 4, class: "comp", style: "fill:var(--surface)" }, g);
    var lever = el("line", { x1: x1, y1: y, x2: x2, y2: y, class: "comp-line", style: "transform-origin:" + x1 + "px " + y + "px; transform-box: view-box" }, g);
    g.lever = lever;
    g.set = function (c) { lever.style.transform = c ? "rotate(0deg)" : "rotate(-28deg)"; };
    g.set(closed);
    return g;
  };

  P.arrow = function (x, y, dir, cls) {
    var s = 7, d;
    if (dir === "right") d = "M" + (x - s) + " " + (y - s) + "L" + (x + s) + " " + y + "L" + (x - s) + " " + (y + s) + "z";
    else if (dir === "left") d = "M" + (x + s) + " " + (y - s) + "L" + (x - s) + " " + y + "L" + (x + s) + " " + (y + s) + "z";
    else if (dir === "down") d = "M" + (x - s) + " " + (y - s) + "L" + x + " " + (y + s) + "L" + (x + s) + " " + (y - s) + "z";
    else d = "M" + (x - s) + " " + (y + s) + "L" + x + " " + (y - s) + "L" + (x + s) + " " + (y + s) + "z";
    return el("path", { d: d, class: "arrow" + (cls ? " " + cls : "") }, this.gLabels);
  };

  P.group = function (cls) { return el("g", { class: cls }, this.gComps); };
  P.raw = function (tag, attrs, parent) { return el(tag, attrs, parent || this.gComps); };

  /* ---------- current flow ---------- */
  P._addFlow = function (key, path) {
    var len = path.getTotalLength ? path.getTotalLength() : 0;
    if (!len) return;
    var n = Math.max(2, Math.round(len / 30));
    var item = { path: path, dots: [], anims: [], len: len };
    for (var k = 0; k < n; k++) {
      var dot = el("circle", { cx: 0, cy: 0, r: 3.3, class: "dot" }, this.gDots);
      item.dots.push(dot);
      if (A && A.animate && A.svg) {
        var mp = A.svg.createMotionPath(path, (k + 0.001) / n);
        var anim = A.animate(dot, {
          translateX: mp.translateX, translateY: mp.translateY,
          duration: len * 14, ease: "linear", loop: true, autoplay: false
        });
        item.anims.push(anim);
      } else {
        // static fallback: spread the dots along the path
        var pt = path.getPointAtLength(len * (k + 0.5) / n);
        dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
      }
    }
    (this.flows[key] = this.flows[key] || []).push(item);
    this._applyKey(key);
  };

  /** currents: {key: amps}. ref: the current that gives "normal" speed */
  P.setCurrents = function (currents, ref) {
    if (ref) this.ref = ref;
    for (var k in currents) this.currents[k] = currents[k];
    this._apply();
  };
  P.setPlaying = function (on) { this.playing = on; this._apply(); };
  P.setElectrons = function (on) {
    this.electrons = on;
    this.svg.classList.toggle("electrons", on);
    this._apply();
  };
  P._apply = function () { for (var k in this.flows) this._applyKey(k); };
  P._applyKey = function (key) {
    var I = this.currents[key] || 0;
    var mag = Math.abs(I);
    var on = mag > this.ref * 1e-4;
    var speed = on ? Math.min(3, Math.max(0.12, mag / this.ref)) : 0;
    var forward = I >= 0;
    if (this.electrons) forward = !forward;
    var run = on && this.playing && this.visible && !reduced();
    this.flows[key].forEach(function (item) {
      item.path.classList.toggle("live", on);
      item.dots.forEach(function (d) { d.style.display = on ? "" : "none"; });
      item.anims.forEach(function (a) {
        a.speed = speed || 1;
        // anime.js v4: play() runs forward, reverse() runs backward; both resume the timer
        if (run) { if (forward) a.play(); else a.reverse(); }
        else a.pause();
      });
      if (!run && on && item.anims.length && !item._seeded) {
        // reduced motion / paused before first run: render once so dots sit spread along the wire
        item.anims.forEach(function (a) { a.seek(1); });
        item._seeded = true;
      }
    });
  };

  /* ---------- toolbar (play/pause + conventional/electron flow) ---------- */
  P.toolbar = function (stage) {
    var self = this;
    var bar = document.createElement("div");
    bar.className = "sim-toolbar";
    bar.innerHTML = '<button type="button" class="btn btn-sm" data-play aria-pressed="false">إيقاف الحركة</button>' +
      '<button type="button" class="btn btn-sm" data-dir aria-pressed="false" title="بدّل بين اتجاه التيار الاصطلاحي واتجاه حركة الإلكترونات">التيار الاصطلاحي</button>';
    stage.insertBefore(bar, stage.firstChild);
    var play = bar.querySelector("[data-play]"), dir = bar.querySelector("[data-dir]");
    if (reduced()) { play.hidden = true; }
    play.addEventListener("click", function () {
      self.setPlaying(!self.playing);
      play.textContent = self.playing ? "إيقاف الحركة" : "تشغيل الحركة";
      play.setAttribute("aria-pressed", String(!self.playing));
    });
    dir.addEventListener("click", function () {
      self.setElectrons(!self.electrons);
      dir.textContent = self.electrons ? "حركة الإلكترونات" : "التيار الاصطلاحي";
      dir.setAttribute("aria-pressed", String(self.electrons));
    });
    return bar;
  };

  window.Circuit = {
    create: function (container, opts) { return new Circuit(container, opts); },
    el: el,
    setText: setText
  };
})();
