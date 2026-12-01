/* calc.js — pure DC-circuit maths used by the calculators, the virtual lab and the tests.
   No DOM access here, so the same file runs in the browser and in Node (tests/run-tests.js). */
(function (root, factory) {
  var Calc = factory();
  if (typeof module === "object" && module.exports) module.exports = Calc;
  else root.Calc = Calc;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var E_CHARGE = 1.602176634e-19; // elementary charge, C (exact, SI 2019)

  // Resistivity at 20 °C in Ω·m. Copper: IEC 60028 annealed copper standard; others from Boylestad table 3.1.
  var RESISTIVITY = {
    copper: { name: "نحاس", rho: 1.7241e-8 },
    aluminum: { name: "ألومنيوم", rho: 2.825e-8 },
    silver: { name: "فضة", rho: 1.645e-8 },
    gold: { name: "ذهب", rho: 2.44e-8 },
    nichrome: { name: "نيكروم", rho: 1.0e-6 }
  };

  var PREFIXES = [
    { p: "G", f: 1e9 }, { p: "M", f: 1e6 }, { p: "k", f: 1e3 }, { p: "", f: 1 },
    { p: "m", f: 1e-3 }, { p: "µ", f: 1e-6 }, { p: "n", f: 1e-9 }, { p: "p", f: 1e-12 }
  ];

  /**
   * Format with an SI prefix and `sig` significant figures (default 3).
   * si(0.0094, "A") -> "9.4 mA";  si(0.0094, "A", 3, true) -> "9.40 mA" (keep zeros, meter style)
   */
  function si(value, unit, sig, keepZeros) {
    sig = sig || 3;
    if (value === Infinity) return "∞ " + unit;
    if (!isFinite(value)) return "— " + unit;
    if (Math.abs(value) < 1e-15) return (keepZeros ? (0).toFixed(sig - 1) : "0") + " " + unit;
    var a = Math.abs(value);
    var pre = PREFIXES[PREFIXES.length - 1];
    for (var k = 0; k < PREFIXES.length; k++) {
      // 0.9995 so that 999.96 rounds up into the next prefix instead of showing "1000 m"
      if (a >= PREFIXES[k].f * 0.9995) { pre = PREFIXES[k]; break; }
    }
    var scaled = value / pre.f;
    var mag = Math.floor(Math.log10(Math.abs(scaled)));
    if (Math.abs(scaled) >= 999.5) mag = 3;
    var decimals = Math.min(6, Math.max(0, sig - 1 - mag));
    var txt = scaled.toFixed(decimals);
    if (!keepZeros && txt.indexOf(".") > -1) txt = txt.replace(/0+$/, "").replace(/\.$/, "");
    return txt + " " + pre.p + unit;
  }

  /** fixed number of decimals, trimming nothing (for tables) */
  function fix(v, d) { return isFinite(v) ? Number(v).toFixed(d) : "—"; }

  /* ---------- basic laws ---------- */
  function current(Q, t) { return Q / t; }               // I = Q / t
  function charge(I, t) { return I * t; }                // Q = I t
  function voltageFromEnergy(W, Q) { return W / Q; }     // V = W / Q
  function electrons(Q) { return Q / E_CHARGE; }
  function conductance(R) { return 1 / R; }              // G = 1 / R
  function wireResistance(rho, L, A_m2) { return rho * L / A_m2; } // R = ρL/A

  /**
   * Ohm + power: give any two of V, I, R, P (others null/undefined) and get all four.
   * Returns null when the pair is not solvable (e.g. zero division).
   */
  function solveOhm(o) {
    var V = num(o.V), I = num(o.I), R = num(o.R), P = num(o.P);
    var have = [V, I, R, P].filter(function (x) { return x !== null; }).length;
    if (have < 2) return null;
    if (V !== null && I !== null) { R = I !== 0 ? V / I : Infinity; P = V * I; }
    else if (V !== null && R !== null) { I = V / R; P = V * V / R; }
    else if (I !== null && R !== null) { V = I * R; P = I * I * R; }
    else if (P !== null && V !== null) { I = P / V; R = V * V / P; }
    else if (P !== null && I !== null) { V = P / I; R = P / (I * I); }
    else if (P !== null && R !== null) { V = Math.sqrt(P * R); I = Math.sqrt(P / R); }
    return { V: V, I: I, R: R, P: P };
  }
  function num(x) { return x === null || x === undefined || x === "" || isNaN(x) ? null : Number(x); }

  function power(V, I) { return V * I; }
  function energyJ(P, t_s) { return P * t_s; }
  function energyKWh(P_W, hours) { return P_W * hours / 1000; }
  function efficiency(Pout, Pin) { return Pout / Pin; }
  /** maximum safe voltage and current for a resistor of rating Prated */
  function ratedLimits(Prated, R) { return { Vmax: Math.sqrt(Prated * R), Imax: Math.sqrt(Prated / R) }; }

  /* ---------- connections ---------- */
  function series(rs) { return rs.reduce(function (s, r) { return s + r; }, 0); }
  function parallel(rs) {
    if (rs.some(function (r) { return r === 0; })) return 0;
    return 1 / rs.reduce(function (s, r) { return s + 1 / r; }, 0);
  }
  function par2(a, b) { return a * b / (a + b); }

  /** R1 in series with (R2 ∥ R3) fed by E — the standard mixed circuit used in units 3/4 and lab 4 */
  function mixed(E, R1, R2, R3) {
    var Rp = par2(R2, R3), RT = R1 + Rp, IT = E / RT;
    var V1 = IT * R1, Vp = IT * Rp;
    var I2 = Vp / R2, I3 = Vp / R3;
    return { RT: RT, Rp: Rp, IT: IT, V1: V1, Vp: Vp, I2: I2, I3: I3,
      P1: IT * IT * R1, P2: I2 * I2 * R2, P3: I3 * I3 * R3, PS: E * IT };
  }

  /* ---------- dividers ---------- */
  function voltageDivider(Vin, R1, R2) { return Vin * R2 / (R1 + R2); }    // Vout across R2
  function currentDivider(IT, R1, R2) { return { I1: IT * R2 / (R1 + R2), I2: IT * R1 / (R1 + R2) }; }
  /** loaded divider: RL across R2 */
  function loadedDivider(Vin, R1, R2, RL) { var Rp = RL > 0 && isFinite(RL) ? par2(R2, RL) : R2; return Vin * Rp / (R1 + Rp); }

  /* ---------- linear systems ---------- */
  /** solve a11 x + a12 y = b1 ; a21 x + a22 y = b2 (Cramer's rule) */
  function solve2(a11, a12, b1, a21, a22, b2) {
    var D = a11 * a22 - a12 * a21;
    if (Math.abs(D) < 1e-15) return null;
    return { x: (b1 * a22 - a12 * b2) / D, y: (a11 * b2 - b1 * a21) / D, D: D };
  }

  /**
   * Two-source network used in units 6/7 and lab 7.
   * Left branch: E1 (+ at top) in series with R1 to node A. Middle: R3 from A to ground.
   * Right branch: E2 (+ at top) in series with R2 to node A. on1/on2 = false replaces the source by a short.
   * Returns node voltage VA and branch currents with these reference directions:
   *   I1: from E1 towards A (through R1), I3: from A down to ground, I2: from A towards E2 (through R2).
   */
  function twoSource(E1, R1, E2, R2, R3, on1, on2) {
    var e1 = on1 === false ? 0 : E1, e2 = on2 === false ? 0 : E2;
    var VA = (e1 / R1 + e2 / R2) / (1 / R1 + 1 / R2 + 1 / R3);
    return { VA: VA, I1: (e1 - VA) / R1, I3: VA / R3, I2: (VA - e2) / R2 };
  }
  /** Mesh analysis of the same network (clockwise mesh currents Ia left, Ib right) */
  function twoSourceMesh(E1, R1, E2, R2, R3) {
    // (R1+R3) Ia - R3 Ib = E1 ;  -R3 Ia + (R2+R3) Ib = -E2
    var s = solve2(R1 + R3, -R3, E1, -R3, R2 + R3, -E2);
    return { Ia: s.x, Ib: s.y, IR3: s.x - s.y };
  }

  /* ---------- Thevenin / Norton / max power ---------- */
  /** source E with series R1 and shunt R2 across the output terminals */
  function theveninDivider(E, R1, R2) {
    var Vth = E * R2 / (R1 + R2), Rth = par2(R1, R2);
    return { Vth: Vth, Rth: Rth, IN: Vth / Rth, Isc: E / R1 };
  }
  function loadOnThevenin(Vth, Rth, RL) {
    var I = Vth / (Rth + RL);
    return { I: I, V: I * RL, P: I * I * RL };
  }
  function maxPower(Vth, Rth) { return Vth * Vth / (4 * Rth); }

  /* ---------- resistor colour code (IEC 60062) ---------- */
  var COLORS = [
    { key: "black", ar: "أسود", hex: "#111111", digit: 0, mult: 1 },
    { key: "brown", ar: "بني", hex: "#7b3f12", digit: 1, mult: 10, tol: 1 },
    { key: "red", ar: "أحمر", hex: "#d42020", digit: 2, mult: 100, tol: 2 },
    { key: "orange", ar: "برتقالي", hex: "#f07a12", digit: 3, mult: 1e3 },
    { key: "yellow", ar: "أصفر", hex: "#f4d20c", digit: 4, mult: 1e4 },
    { key: "green", ar: "أخضر", hex: "#1f9d3a", digit: 5, mult: 1e5, tol: 0.5 },
    { key: "blue", ar: "أزرق", hex: "#1f5fd6", digit: 6, mult: 1e6, tol: 0.25 },
    { key: "violet", ar: "بنفسجي", hex: "#7b3fd0", digit: 7, mult: 1e7, tol: 0.1 },
    { key: "grey", ar: "رمادي", hex: "#8a8a8a", digit: 8, mult: 1e8, tol: 0.05 },
    { key: "white", ar: "أبيض", hex: "#f5f5f5", digit: 9, mult: 1e9 },
    { key: "gold", ar: "ذهبي", hex: "#c9a43a", mult: 0.1, tol: 5 },
    { key: "silver", ar: "فضي", hex: "#b8bcc4", mult: 0.01, tol: 10 }
  ];
  var COLOR_BY_KEY = {};
  COLORS.forEach(function (c) { COLOR_BY_KEY[c.key] = c; });

  /** digits: array of colour keys (2 or 3), mult: key, tol: key */
  function colorCode(digits, mult, tol) {
    var base = 0;
    for (var i = 0; i < digits.length; i++) {
      var c = COLOR_BY_KEY[digits[i]];
      if (!c || c.digit === undefined) return null;
      base = base * 10 + c.digit;
    }
    var m = COLOR_BY_KEY[mult], t = COLOR_BY_KEY[tol];
    if (!m || !t || t.tol === undefined) return null;
    var value = round(base * m.mult, 6);
    return { value: value, tol: t.tol, min: round(value * (1 - t.tol / 100), 6), max: round(value * (1 + t.tol / 100), 6) };
  }
  function round(v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; }

  /** E12 standard values (one decade) */
  var E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];

  /** relative error helper for answer checking */
  function close(a, b, tolPct) {
    tolPct = tolPct === undefined ? 2 : tolPct;
    if (b === 0) return Math.abs(a) < 1e-9;
    return Math.abs(a - b) / Math.abs(b) <= tolPct / 100;
  }

  return {
    E_CHARGE: E_CHARGE, RESISTIVITY: RESISTIVITY, COLORS: COLORS, COLOR_BY_KEY: COLOR_BY_KEY, E12: E12,
    si: si, fix: fix, close: close, round: round,
    current: current, charge: charge, voltageFromEnergy: voltageFromEnergy, electrons: electrons,
    conductance: conductance, wireResistance: wireResistance,
    solveOhm: solveOhm, power: power, energyJ: energyJ, energyKWh: energyKWh, efficiency: efficiency, ratedLimits: ratedLimits,
    series: series, parallel: parallel, par2: par2, mixed: mixed,
    voltageDivider: voltageDivider, currentDivider: currentDivider, loadedDivider: loadedDivider,
    solve2: solve2, twoSource: twoSource, twoSourceMesh: twoSourceMesh,
    theveninDivider: theveninDivider, loadOnThevenin: loadOnThevenin, maxPower: maxPower,
    colorCode: colorCode
  };
});
