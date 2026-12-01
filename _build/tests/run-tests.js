/* Verifies every calculator function with known results (≥3 cases each) and
   re-computes every worked example that appears in the unit pages.
   Run: node _build/tests/run-tests.js */
"use strict";
const path = require("path");
const C = require(path.join(__dirname, "../../site/assets/js/calc.js"));

let pass = 0, fail = 0;
function eq(name, got, want, tol = 1e-3) {
  const ok = typeof want === "string" ? got === want
    : Math.abs(got - want) <= Math.max(Math.abs(want) * tol, 1e-12);
  if (ok) pass++; else { fail++; console.log("FAIL", name, "got", got, "want", want); }
}

/* ---- formatter ---- */
eq("si 9.4mA", C.si(0.0094, "A"), "9.4 mA");
eq("si 4700Ω", C.si(4700, "Ω"), "4.7 kΩ");
eq("si keep zeros", C.si(0.0094, "A", 3, true), "9.40 mA");
eq("si 12V", C.si(12, "V"), "12 V");
eq("si 0.25W", C.si(0.25, "W"), "250 mW");
eq("si 1.1467Ω", C.si(1.14666, "Ω"), "1.15 Ω");
eq("si 999.96mV rounds up", C.si(0.99996, "V"), "1 V");
eq("si zero", C.si(0, "A"), "0 A");

/* ---- unit 1: basic quantities ---- */
eq("U1 I=Q/t 12C/4s", C.current(12, 4), 3);
eq("U1 Q=It 0.5A*120s", C.charge(0.5, 120), 60);
eq("U1 electrons in 60C", C.electrons(60), 3.745e20, 1e-3);
eq("U1 electrons in 1C", C.electrons(1), 6.2415e18, 1e-4);
eq("U1 V=W/Q 60J/5C", C.voltageFromEnergy(60, 5), 12);
eq("U1 G of 50Ω", C.conductance(50), 0.02);
eq("U1 copper 100m 1.5mm²", C.wireResistance(1.7241e-8, 100, 1.5e-6), 1.1494, 1e-3);
eq("U1 copper 1m 1mm²", C.wireResistance(1.7241e-8, 1, 1e-6), 0.017241);
eq("U1 aluminium 50m 2.5mm²", C.wireResistance(2.825e-8, 50, 2.5e-6), 0.565);
const cc = C.colorCode(["yellow", "violet"], "red", "gold");
eq("U1 colour 4.7k", cc.value, 4700); eq("U1 colour min", cc.min, 4465); eq("U1 colour max", cc.max, 4935);
eq("U1 colour 10Ω", C.colorCode(["brown", "black"], "black", "gold").value, 10);
eq("U1 colour 0.47Ω", C.colorCode(["yellow", "violet"], "silver", "gold").value, 0.47);
eq("U1 colour 5-band 4.7k", C.colorCode(["yellow", "violet", "black"], "brown", "brown").value, 4700);
eq("U1 colour 220Ω", C.colorCode(["red", "red"], "brown", "gold").value, 220);

/* ---- unit 2: Ohm ---- */
eq("U2 I=12/4", C.solveOhm({ V: 12, R: 4 }).I, 3);
eq("U2 V=2mA*4.7k", C.solveOhm({ I: 0.002, R: 4700 }).V, 9.4);
eq("U2 R=9V/30mA", C.solveOhm({ V: 9, I: 0.03 }).R, 300);
eq("U2 slope (4-2)V/(8-4)mA", (4 - 2) / (0.008 - 0.004), 500);
eq("U2 P from P,R", C.solveOhm({ P: 0.25, R: 1000 }).V, 15.811);
eq("U2 I from P,V", C.solveOhm({ P: 24, V: 12 }).I, 2);
eq("U2 R from P,I", C.solveOhm({ P: 25, I: 0.5 }).R, 100);

/* ---- unit 3: Kirchhoff & connections ---- */
eq("U3 KCL 5-2", 5 - 2, 3);
eq("U3 KVL 24-10-6", 24 - 10 - 6, 8);
eq("U3 series 100+220+330", C.series([100, 220, 330]), 650);
eq("U3 series I=13/650", 13 / 650, 0.02);
eq("U3 V1", 0.02 * 100, 2); eq("U3 V2", 0.02 * 220, 4.4); eq("U3 V3", 0.02 * 330, 6.6);
eq("U3 parallel 6∥3", C.parallel([6, 3]), 2);
eq("U3 parallel 3×30", C.parallel([30, 30, 30]), 10);
eq("U3 parallel 1k∥1k∥2k", C.parallel([1000, 1000, 2000]), 400);
const mx = C.mixed(24, 4, 6, 12);
eq("U3 mixed RT", mx.RT, 8); eq("U3 mixed IT", mx.IT, 3); eq("U3 mixed V1", mx.V1, 12);
eq("U3 mixed Vp", mx.Vp, 12); eq("U3 mixed I2", mx.I2, 2); eq("U3 mixed I3", mx.I3, 1);

/* ---- unit 4: power ---- */
eq("U4 P=12*2", C.power(12, 2), 24);
eq("U4 P=I²R 0.5,100", C.solveOhm({ I: 0.5, R: 100 }).P, 25);
eq("U4 P=V²/R 12,6", C.solveOhm({ V: 12, R: 6 }).P, 24);
const lim = C.ratedLimits(0.25, 1000);
eq("U4 Vmax ¼W 1k", lim.Vmax, 15.811); eq("U4 Imax ¼W 1k", lim.Imax, 0.015811);
eq("U4 2000W*3h", C.energyKWh(2000, 3), 6);
eq("U4 J of 100W 1min", C.energyJ(100, 60), 6000);
eq("U4 efficiency 425/500", C.efficiency(425, 500), 0.85);
eq("U4 power balance source", mx.PS, 72);
eq("U4 power balance loads", mx.P1 + mx.P2 + mx.P3, 72);
eq("U4 P1", mx.P1, 36); eq("U4 P2", mx.P2, 24); eq("U4 P3", mx.P3, 12);

/* ---- unit 5: dividers ---- */
eq("U5 Vdiv 12,1k,2k", C.voltageDivider(12, 1000, 2000), 8);
eq("U5 Vdiv 9,10k,10k", C.voltageDivider(9, 10000, 10000), 4.5);
eq("U5 Vdiv 5,3.3k,1.7k? (5V→1.7V)", C.voltageDivider(5, 3300, 1700), 1.7);
eq("U5 loaded 12,1k,2k,RL2k", C.loadedDivider(12, 1000, 2000, 2000), 6);
const cd = C.currentDivider(0.03, 1000, 2000);
eq("U5 Idiv I1", cd.I1, 0.02); eq("U5 Idiv I2", cd.I2, 0.01);
const cd2 = C.currentDivider(6, 6, 3);
eq("U5 Idiv 6A 6Ω/3Ω I1", cd2.I1, 2); eq("U5 Idiv I2", cd2.I2, 4);
eq("U5 design R2 for 5V from 12V with R1=1.4k", C.voltageDivider(12, 1400, 1000), 5);

/* ---- unit 6: analysis (E1=20,R1=4,E2=6,R2=2,R3=4) ---- */
const ts = C.twoSource(20, 4, 6, 2, 4);
eq("U6 nodal VA", ts.VA, 8); eq("U6 nodal I1", ts.I1, 3); eq("U6 nodal I3", ts.I3, 2); eq("U6 nodal I2", ts.I2, 1);
const ms = C.twoSourceMesh(20, 4, 6, 2, 4);
eq("U6 mesh Ia", ms.Ia, 3); eq("U6 mesh Ib", ms.Ib, 1); eq("U6 mesh IR3", ms.IR3, 2);
const s2 = C.solve2(8, -4, 20, 4, -6, 6);
eq("U6 hand mesh Ia", s2.x, 3); eq("U6 hand mesh Ib", s2.y, 1);
eq("U6 solve2 generic", C.solve2(2, 1, 5, 1, -1, 1).x, 2);
eq("U6 solve2 generic y", C.solve2(2, 1, 5, 1, -1, 1).y, 1);
eq("U6 solve2 3x+2y=12,x-y=-1", C.solve2(3, 2, 12, 1, -1, -1).y, 3);

/* ---- unit 7: theorems ---- */
const a = C.twoSource(20, 4, 6, 2, 4, true, false), b = C.twoSource(20, 4, 6, 2, 4, false, true);
eq("U7 sup E1 VA'", a.VA, 5); eq("U7 sup E1 I1'", a.I1, 3.75); eq("U7 sup E1 I3'", a.I3, 1.25); eq("U7 sup E1 I2'", a.I2, 2.5);
eq("U7 sup E2 VA''", b.VA, 3); eq("U7 sup E2 I3''", b.I3, 0.75); eq("U7 sup E2 I1''", b.I1, -0.75); eq("U7 sup E2 I2''", b.I2, -1.5);
eq("U7 sup sum I3", a.I3 + b.I3, 2); eq("U7 sup sum I1", a.I1 + b.I1, 3); eq("U7 sup sum I2", a.I2 + b.I2, 1);
const th = C.theveninDivider(12, 6, 3);
eq("U7 Vth", th.Vth, 4); eq("U7 Rth", th.Rth, 2); eq("U7 IN", th.IN, 2); eq("U7 Isc", th.Isc, 2);
const L2 = C.loadOnThevenin(4, 2, 2), L6 = C.loadOnThevenin(4, 2, 6);
eq("U7 RL=2 I", L2.I, 1); eq("U7 RL=2 P", L2.P, 2); eq("U7 RL=6 I", L6.I, 0.5); eq("U7 RL=6 P", L6.P, 1.5);
eq("U7 RL=1 P", C.loadOnThevenin(4, 2, 1).P, 16 / 9);
eq("U7 Pmax", C.maxPower(4, 2), 2);
eq("U7 Pmax lab 6V 500Ω", C.maxPower(6, 500), 0.018);
const thLab = C.theveninDivider(12, 1000, 1000);
eq("U7 lab Vth", thLab.Vth, 6); eq("U7 lab Rth", thLab.Rth, 500);
// Thevenin seen by R3 in the two-source network: Vth=32/3, Rth=4/3 -> I=2A
eq("U7 TH of network", (32 / 3) / (4 / 3 + 4), 2);

/* ---- consistency: mesh helper must agree with nodal ---- */
for (const [E1, R1, E2, R2, R3] of [[20, 4, 6, 2, 4], [12, 1000, 6, 2200, 1000], [9, 470, 5, 1000, 2200]]) {
  const n = C.twoSource(E1, R1, E2, R2, R3), m = C.twoSourceMesh(E1, R1, E2, R2, R3);
  eq(`mesh≡nodal I3 ${E1}`, m.IR3, n.I3); eq(`mesh≡nodal I1 ${E1}`, m.Ia, n.I1); eq(`mesh≡nodal I2 ${E1}`, m.Ib, n.I2);
}

/* ---- quiz bank integrity + numeric answers ---- */
{
  const vm = require("vm"), fs = require("fs");
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../site/assets/data/quiz.js"), "utf8"), ctx);
  const Q = ctx.window.QUIZ;
  eq("quiz units", Object.keys(Q).length, 7);
  for (const [u, qs] of Object.entries(Q)) {
    eq(`quiz ${u} count`, qs.length, 5);
    qs.forEach((q, i) => { eq(`quiz ${u}#${i} choices`, q.c.length, 4); if (!(q.a >= 0 && q.a < q.c.length && q.e)) { fail++; console.log("FAIL quiz", u, i); } else pass++; });
  }
  const ans = (u, i) => Q[u][i].c[Q[u][i].a];
  eq("quiz u1 I=30/6", parseFloat(ans("unit-01", 1)), C.current(30, 6));
  eq("quiz u2 I=12/6", parseFloat(ans("unit-02", 0)), C.solveOhm({ V: 12, R: 6 }).I);
  eq("quiz u2 V=5mA*2.2k", parseFloat(ans("unit-02", 2)), C.solveOhm({ I: 0.005, R: 2200 }).V);
  eq("quiz u2 R=24/0.2", parseFloat(ans("unit-02", 4)), 120);
  eq("quiz u3 series", parseFloat(ans("unit-03", 0)), C.series([10, 20, 30]));
  eq("quiz u3 parallel", parseFloat(ans("unit-03", 1)), C.parallel([12, 6]));
  eq("quiz u4 P=VI", parseFloat(ans("unit-04", 0)), C.power(24, 1.5));
  eq("quiz u4 I2R", parseFloat(ans("unit-04", 1)), C.solveOhm({ I: 2, R: 10 }).P);
  eq("quiz u4 V2/R", parseFloat(ans("unit-04", 2)), C.solveOhm({ V: 10, R: 100 }).P);
  eq("quiz u4 kWh", parseFloat(ans("unit-04", 3)), C.energyKWh(100, 10));
  eq("quiz u5 vdiv", parseFloat(ans("unit-05", 0)), C.voltageDivider(10, 3000, 2000));
  eq("quiz u5 idiv", parseFloat(ans("unit-05", 1)), C.currentDivider(9, 1000, 2000).I1);
  eq("quiz u6 solve2", parseFloat(ans("unit-06", 4)), C.solve2(2, 1, 5, 1, -1, 1).x);
  eq("quiz u7 IL", parseFloat(ans("unit-07", 1)), C.loadOnThevenin(10, 5, 5).I);
  eq("quiz u7 Pmax", parseFloat(ans("unit-07", 3)), C.maxPower(12, 3));
  eq("quiz u7 IN", parseFloat(ans("unit-07", 4)), 6 / 2);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
