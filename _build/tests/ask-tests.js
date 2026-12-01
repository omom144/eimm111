/* Checks the «اسأل المدرّب» engine in Node: ranking of typical questions and numeric solving.
   Run: node _build/tests/ask-tests.js */
"use strict";
const path = require("path");
const fs = require("fs");
const vm = require("vm");
const site = path.join(__dirname, "../../site/assets");
const ctx = { window: {}, document: { querySelector: () => null, addEventListener() {} }, location: { search: "" }, URLSearchParams, console };
ctx.window.Calc = require(path.join(site, "js/calc.js"));
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(site, "data/ask.js"), "utf8"), ctx);
ctx.window.ASK_DATA = ctx.window.ASK_DATA;
vm.runInContext("var window = this.window;", ctx);
vm.runInContext(fs.readFileSync(path.join(site, "js/ask.js"), "utf8").replace("(function () {", "(function () { var window = this && this.window ? this.window : globalThis.window;"), ctx);
const E = ctx.window.AskEngine;
let pass = 0, fail = 0;
function top(q, wantQ) {
  const r = E.rank(q).list[0];
  const ok = r && r.d.q === wantQ && r.s >= 3;
  if (ok) pass++; else { fail++; console.log("FAIL rank:", q, "→", r && r.d.q, r && r.s.toFixed(2)); }
}
function hasNum(q, re) {
  const html = E.answer(q);
  if (re.test(html)) pass++; else { fail++; console.log("FAIL num:", q, "\n   ", html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 220)); }
}
console.log("entries:", ctx.window.ASK_DATA.length);
if (ctx.window.ASK_DATA.length >= 50) pass++; else { fail++; console.log("FAIL: fewer than 50 entries"); }

top("وش هو قانون اوم", "ما هو قانون أوم؟");
top("قانون كيرشوف للتيار", "ما هو قانون كيرشوف للتيار KCL؟");
top("اشرح لي kvl", "ما هو قانون كيرشوف للجهد KVL؟");
top("كيف احسب المقاومة المكافئة للتوازي", "كيف أحسب المقاومة المكافئة على التوازي؟");
top("المقاومه المكافئه على التوالي", "كيف أحسب المقاومة المكافئة على التوالي؟");
top("نظرية ثفنن", "ما هي نظرية ثفنن وكيف أجد V_Th و R_Th؟");
top("ثيفنن", "ما هي نظرية ثفنن وكيف أجد V_Th و R_Th؟");
top("نظريه نورتون", "ما هي نظرية نورتن وكيف أحوّل بين ثفنن ونورتن؟");
top("اقصى قدرة", "ما هي نظرية نقل أقصى قدرة؟");
top("مقسم الجهد", "ما هي قاعدة مقسّم الجهد؟");
top("مقسم التيار", "ما هي قاعدة مقسّم التيار؟");
top("كيف اقرا الوان المقاومة", "كيف أقرأ كود ألوان المقاومة؟");
top("الحلقة الذهبية في المقاومة", "ماذا تعني الحلقة الذهبية أو الفضية في المقاومة؟");
top("كيف اقيس التيار بالافوميتر", "كيف أقيس التيار بالملتيميتر؟");
top("كيف اقيس الجهد", "كيف أقيس الجهد بالملتيميتر؟");
top("نظرية التراكب", "ما هي نظرية التراكب؟");
top("طريقة الحلقات mesh", "ما هي طريقة تيارات الحلقات (Mesh)؟");
top("طريقة جهود العقد", "ما هي طريقة جهود العقد (Nodal)؟");
top("الفرق بين القدرة والطاقة", "ما الفرق بين القدرة والطاقة؟");
top("ما هو الكيلوواط ساعة", "ما هو الكيلوواط ساعة؟");
top("قواعد السلامة", "ما أهم قواعد السلامة في معمل الكهرباء؟");
top("الصدمة الكهربائية على جسم الانسان", "ما خطر التيار الكهربائي على جسم الإنسان؟");
top("كيف استخدمتم الذكاء الاصطناعي", "كيف استُخدم الذكاء الاصطناعي في هذا الموقع؟");
top("كيرشف", "ما هو قانون كيرشوف للتيار KCL؟"); // typo → still Kirchhoff family
top("مقاومة الموصل تعتمد على ايش", "على ماذا تعتمد مقاومة الموصل؟");
top("الكفاءة", "ما هي الكفاءة؟");
top("ماذا يحدث لو وصلت الاميتر على التوازي", "ماذا يحدث لو وصلت الأميتر على التوازي؟");
top("التيار المستمر والمتردد", "ما الفرق بين التيار المستمر والتيار المتردد؟");
top("الاشارة السالبة للتيار", "ماذا تعني الإشارة السالبة للتيار في الحل؟");
top("قاعدة كرامر", "ما هي قاعدة كرامر لحل معادلتين؟");

hasNum("جهد 12 فولت ومقاومة 4 أوم كم التيار؟", /3 A/);
hasNum("مقاومة 4.7 كيلو أوم يمر فيها 2 ملي أمبير، كم الجهد؟", /9\.4 V/);
hasNum("V=9v I=30mA R=?", /300 Ω/);
hasNum("جهد ١٢ فولت وتيار ٢ أمبير كم القدرة", /24 W/);
hasNum("مقاومات 100 و220 و330 أوم على التوالي", /650 Ω/);
hasNum("مقاومتان 6 و3 اوم على التوازي", /2 Ω/);
hasNum("مقاومة 2.2MΩ وجهد 11 فولت", /5 µA/);
hasNum("قدرة 0.25 واط ومقاومة 1 كيلو أوم", /15\.81 V/);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
