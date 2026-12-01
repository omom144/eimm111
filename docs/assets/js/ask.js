/* ask.js — «اسأل المدرّب»: an offline Arabic question-answering engine (no API key, no network).
   1) normalises Arabic (hamza forms, taa marbuta, diacritics, Arabic-Indic digits)
   2) maps words to concepts with a synonym table + typo-tolerant bigram matching
   3) ranks the knowledge base, and
   4) solves Ohm / power and series / parallel problems written in the question itself. */
(function () {
  "use strict";
  var DATA = window.ASK_DATA || [], C = window.Calc, EE = window.EE || {}, M = window.Motion;

  /* ---------- normalisation ---------- */
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[ً-ٰٟـ]/g, "")          // diacritics + tatweel
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/٫/g, ".").replace(/،/g, ",")
      .replace(/ω/g, "Ω")
      .replace(/(^|[^\d])\.|\.(?!\d)/g, "$1 ")                // keep decimal points (4.7), drop other dots
      .replace(/[؟?!:;"'()\[\]{}«»…\-_/\\=,]+/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  var STOP = "ما ماذا هو هي كيف في من علي على الي الى عن هل لماذا لما او و ثم ان هذا هذه التي الذي اذا عند مع بين لو يا انا ممكن اريد ابي ودي اشرح اشرحلي شرح لي بس وش ايش شو تكفي the is what how a an of to in".split(" ");
  var STOPSET = {}; STOP.forEach(function (w) { STOPSET[norm(w)] = 1; });

  var SYN = {
    charge: "شحنه شحنات كولوم coulomb charge",
    define: "تعريف عرف معني المقصود يقصد مفهوم define meaning",
    current: "تيار التيار تيارات امبير امبيرات current ampere amp",
    direction: "اتجاه يتحرك حركه اصطلاحي direction",
    electron: "الكترون الكترونات electron electrons",
    voltage: "جهد الجهد جهود فولت فولتيه volt voltage",
    resistance: "مقاومه مقاومات المقاومه resistance",
    resistor: "مقاومه مقاومات resistor",
    wire: "سلك اسلاك كيبل كابل wire cable",
    factor: "عوامل يعتمد تعتمد تتوقف factors depend",
    resistivity: "مقاوميه resistivity رو",
    conductance: "مواصله سيمنز conductance siemens",
    conductor: "موصل موصلات موصله conductor",
    insulator: "عازل عوازل عازله اشباه شبه insulator semiconductor",
    dc: "مستمر المستمر dc",
    ac: "متردد المتردد متناوب ac",
    prefix: "بادئه بادئات كيلو ملي مللي ميكرو ميجا ميغا نانو prefix prefixes kilo milli micro mega",
    color: "لون الوان الالوان كود color colour code",
    tolerance: "سماحيه تفاوت ذهبي ذهبيه فضي فضيه tolerance",
    count: "عدد",
    emf: "دافعه emf",
    source: "مصدر مصادر بطاريه بطاريات source battery",
    ohm: "اوم ohm",
    law: "قانون قوانين law",
    calculate: "احسب حساب نحسب اوجد ايجاد calculate",
    graph: "منحني رسم بياني graph curve",
    slope: "ميل slope",
    ohmic: "اوميه اومي ohmic خطيه",
    nonlinear: "لاخطيه مصباح دايود ثنائي nonlinear diode lamp",
    triangle: "مثلث triangle",
    kirchhoff: "كيرشوف كرشوف كيرشهوف كيرتشوف كيرشف kirchhoff kirchoff",
    kcl: "kcl",
    kvl: "kvl",
    node: "عقده node",
    branch: "فرع فروع branch",
    loop: "حلقه مسار loop",
    series: "توالي التوالي تتالي series",
    equivalent: "مكافئه المكافئه مكافيه مكافئ equivalent total",
    parallel: "توازي التوازي parallel",
    property: "خصائص خواص مميزات صفات properties",
    mixed: "مختلط مختلطه مركب مركبه mixed",
    solve: "احل حل نحل solve",
    home: "بيت بيوت منزل منازل البيوت المنازل home house",
    power: "قدره القدره واط power watt",
    energy: "طاقه الطاقه جول energy joule",
    difference: "الفرق difference",
    kwh: "كيلوواط kwh فاتوره استهلاك",
    rating: "مقننه المقننه تحمل ربع rating rated",
    maximum: "اقصي اعلي اكبر maximum max",
    efficiency: "كفاءه الكفاءه مردود efficiency",
    balance: "توازن balance",
    divider: "مقسم تقسيم مجزي divider",
    loading: "تحميل حمل الحمل loading load",
    design: "اصمم تصميم design",
    potentiometer: "متغيره بوتنشيوميتر بوتينشيوميتر potentiometer pot ريوستات",
    mesh: "حلقات الحلقات mesh",
    nodal: "عقد العقد nodal",
    choose: "متي اختار افضل انسب choose",
    negative: "سالب سالبه negative",
    cramer: "كرامر cramer محدد محددات معادلتين معادلات",
    superposition: "تراكب التراكب superposition",
    deactivate: "اطفي اطفاء الغي الغاء deactivate",
    thevenin: "ثفنن ثيفنن تفنن ثفينن ثفنين thevenin",
    norton: "نورتن نورتون norton",
    maxpower: "maxpower",
    measure: "اقيس قياس نقيس measure",
    multimeter: "ملتيميتر مالتيميتر افوميتر افو multimeter avometer",
    ammeter: "اميتر امبيرميتر ammeter",
    danger: "خطر خطير يحترق احتراق danger",
    safety: "سلامه امان وقايه safety",
    shock: "صدمه صعق shock",
    body: "جسم الانسان body",
    supply: "supply",
    ai: "ذكاء اصطناعي ai claude كلود",
    course: "مقرر المقرر رمز course"
  };
  var PHRASES = [
    ["فرق الجهد", "voltage"], ["اقصي قدره", "maxpower"], ["نقل اقصي", "maxpower"], ["مصدر القدره", "supply"], ["القوه الدافعه", "emf"],
    ["قانون التيار", "kcl"], ["قانون الجهد", "kvl"], ["جهود العقد", "nodal"], ["تيارات الحلقات", "mesh"], ["كيلو واط", "kwh"],
    ["ذكاء اصطناعي", "ai"], ["الذكاء الاصطناعي", "ai"], ["شبه موصل", "insulator"], ["اشباه الموصلات", "insulator"]
  ];
  var VAR2C = {}, VARLIST = [];
  Object.keys(SYN).forEach(function (c) { SYN[c].split(" ").forEach(function (v) { v = norm(v); (VAR2C[v] = VAR2C[v] || []).push(c); VARLIST.push(v); }); });

  function bigrams(s) { var b = {}; for (var i = 0; i < s.length - 1; i++) { var g = s.substr(i, 2); b[g] = (b[g] || 0) + 1; } return b; }
  function dice(a, b) {
    if (a.length < 2 || b.length < 2) return 0;
    var A = bigrams(a), B = bigrams(b), inter = 0, na = 0, nb = 0, k;
    for (k in A) { na += A[k]; if (B[k]) inter += Math.min(A[k], B[k]); }
    for (k in B) nb += B[k];
    return 2 * inter / (na + nb);
  }
  function stripPrefix(t) {
    var p = ["وال", "بال", "فال", "كال", "لل", "ال", "و", "ب", "ف", "ل"];
    for (var i = 0; i < p.length; i++) if (t.indexOf(p[i]) === 0 && t.length - p[i].length >= 3) return t.slice(p[i].length);
    return t;
  }
  /** concepts present in a (normalised) text */
  function concepts(text) {
    var found = {}, tokens = text.split(" ").filter(function (t) { return t && !STOPSET[t]; });
    PHRASES.forEach(function (p) { if (text.indexOf(norm(p[0])) > -1) found[p[1]] = 1; });
    tokens.forEach(function (t) {
      var cands = [t, stripPrefix(t)];
      var hit = false;
      cands.forEach(function (c) { if (VAR2C[c]) { VAR2C[c].forEach(function (x) { found[x] = 1; }); hit = true; } });
      if (hit || /^\d/.test(t)) return;
      // typo tolerance: best bigram match among variants of length ≥ 4
      var base = stripPrefix(t), best = 0, bestV = null;
      if (base.length < 4) return;
      VARLIST.forEach(function (v) { if (v.length >= 4) { var d = dice(base, v); if (d > best) { best = d; bestV = v; } } });
      if (best >= 0.72) VAR2C[bestV].forEach(function (x) { found[x] = 1; });
    });
    return { set: found, tokens: tokens };
  }
  var WEAK = { define: 1, calculate: 1, law: 1, count: 1, property: 1, solve: 1, choose: 1, difference: 1 };
  var INDEX = DATA.map(function (d) { return { d: d, qn: concepts(norm(d.q)).tokens }; });

  function rank(q) {
    var n = norm(q), cs = concepts(n);
    var res = INDEX.map(function (it) {
      var s = 0, matched = 0;
      it.d.k.forEach(function (k) { if (cs.set[k]) { s += WEAK[k] ? 1 : 3; matched++; } });
      cs.tokens.forEach(function (t) { if (it.qn.indexOf(t) > -1) s += 0.75; });
      if (matched) s += 2 * matched / it.d.k.length;
      return { d: it.d, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    return { list: res, cs: cs };
  }

  /* ---------- numeric problems ---------- */
  var PFX = { "m": 1e-3, "ملي": 1e-3, "مللي": 1e-3, "ميلي": 1e-3, "k": 1e3, "كيلو": 1e3, "ك": 1e3, "M": 1e6, "ميجا": 1e6, "ميغا": 1e6, "u": 1e-6, "µ": 1e-6, "ميكرو": 1e-6 };
  var UNITS = [
    { re: /^(v|فولت|فولتات|volt|volts)$/, q: "V" }, { re: /^(a|امبير|امبيرات|amp|amps|ampere)$/, q: "I" },
    { re: /^(Ω|اوم|ohm|ohms)$/, q: "R" }, { re: /^(w|واط|watt|watts)$/, q: "P" }
  ];
  var QWORD = [{ re: /^(ال|ب|و|وال|بال)?(جهد|فولتيه)$/, q: "V" }, { re: /^(ال|ب|و|وال|بال)?تيار$/, q: "I" }, { re: /^(ال|ب|و|وال|بال)?(مقاومه|مقاومات)$/, q: "R" }, { re: /^(ال|ب|و|وال|بال)?قدره$/, q: "P" }];
  function unitOf(tok) {
    // attached forms like 4.7k, 2ma, 12v, 4kΩ
    for (var i = 0; i < UNITS.length; i++) if (UNITS[i].re.test(tok)) return { q: UNITS[i].q, f: 1 };
    var m = tok.match(/^(m|k|M|u|µ)?(v|a|Ω|w|ohm)$/i);
    if (m) {
      var u = m[2].toLowerCase(); var q = u === "v" ? "V" : u === "a" ? "I" : u === "w" ? "P" : "R";
      var p = m[1] ? (m[1] === "M" ? 1e6 : PFX[m[1].toLowerCase()] || 1) : 1;
      return { q: q, f: p };
    }
    return null;
  }
  function extractQuantities(raw) {
    // keep mega (M) distinct from milli (m) before lower-casing
    raw = String(raw).replace(/(\d)\s*M\s*(?=Ω|ohm|اوم|أوم)/g, "$1 ميجا ");
    var text = norm(raw).replace(/(\d)([a-zΩµ؀-ۿ])/gi, "$1 $2").replace(/([؀-ۿ])(\d)/g, "$1 $2");
    var t = text.split(" ");
    var out = [], nums = [];
    for (var i = 0; i < t.length; i++) {
      if (!/^\d+(\.\d+)?$/.test(t[i])) continue;
      var val = parseFloat(t[i]), f = 1, q = null, j = i + 1;
      if (t[j] && PFX[t[j]] !== undefined && t[j] !== "M") { f = PFX[t[j]]; j++; }
      var u = t[j] ? unitOf(t[j]) : null;
      if (u) { q = u.q; f *= u.f; }
      if (!q) { // quantity word before the number: «جهد 12»
        for (var b = i - 1; b >= Math.max(0, i - 2); b--) { for (var w = 0; w < QWORD.length; w++) if (QWORD[w].re.test(t[b])) { q = QWORD[w].q; break; } if (q) break; }
      }
      nums.push({ v: val * f, q: q });
      if (q) out.push({ q: q, v: val * f });
    }
    return { q: out, nums: nums, text: text };
  }
  function m(s) { return '<span class="m">' + s + "</span>"; }
  function solveNumeric(raw, cs) {
    var ex = extractQuantities(raw);
    var si = C.si;
    // series / parallel with a list of resistances
    if ((cs.set.series || cs.set.parallel) && ex.nums.length >= 2) {
      // resistances: numbers tagged as Ω, or untagged numbers (never volts/amps/watts)
      var rs = ex.nums.filter(function (x) { return x.q === "R" || x.q === null; }).map(function (x) { return x.v; });
      if (rs.length < 2) return null;
      var ser = cs.set.series && !cs.set.parallel;
      var RT = ser ? C.series(rs) : C.parallel(rs);
      return "<h4>حل المسألة: مقاومة مكافئة على " + (ser ? "التوالي" : "التوازي") + "</h4>" +
        "<p>المقاومات: " + rs.map(function (r) { return m(si(r, "Ω")); }).join("، ") + "</p>" +
        '<div class="eq">' + (ser ? "R_T = " + rs.map(function (r) { return si(r, "Ω"); }).join(" + ") : "1/R_T = " + rs.map(function (r) { return "1/" + si(r, "Ω"); }).join(" + ")) + "</div>" +
        "<p><b>النتيجة:</b> " + m("R_T = " + si(RT, "Ω", 4)) + "</p>" +
        '<span class="src">المرجع: <a href="units/unit-03.html#explain">الوحدة 3</a> · <a href="tools.html#equiv">حاسبة المكافئة</a></span>';
    }
    var have = {};
    ex.q.forEach(function (x) { if (have[x.q] === undefined) have[x.q] = x.v; });
    var keys = Object.keys(have);
    if (keys.length < 2) return null;
    var pair = {}; keys.slice(0, 2).forEach(function (k) { pair[k] = have[k]; });
    var r = C.solveOhm(pair);
    if (!r || !isFinite(r.I) || !isFinite(r.V)) return null;
    var names = { V: "الجهد", I: "التيار", R: "المقاومة", P: "القدرة" }, units = { V: "V", I: "A", R: "Ω", P: "W" };
    var given = Object.keys(pair).map(function (k) { return names[k] + " " + m(k + " = " + si(pair[k], units[k])); }).join("، ");
    var formulas = {
      "V,R": ["I = V / R", "P = V² / R"], "I,R": ["V = I × R", "P = I² × R"], "I,V": ["R = V / I", "P = V × I"],
      "P,V": ["I = P / V", "R = V² / P"], "I,P": ["V = P / I", "R = P / I²"], "P,R": ["V = √(P × R)", "I = √(P / R)"]
    }[Object.keys(pair).sort().join(",")] || [];
    return "<h4>حل المسألة بقانون أوم والقدرة</h4>" +
      "<p><b>المعطيات:</b> " + given + "</p>" +
      "<p><b>القوانين:</b> " + formulas.map(m).join(" ، ") + "</p>" +
      '<div class="readouts"><div class="readout v"><span>V</span><b>' + si(r.V, "V", 4) + '</b></div><div class="readout i"><span>I</span><b>' + si(r.I, "A", 4) +
      '</b></div><div class="readout r"><span>R</span><b>' + si(r.R, "Ω", 4) + '</b></div><div class="readout p"><span>P</span><b>' + si(r.P, "W", 4) + "</b></div></div>" +
      (r.P > 0.25 && r.R >= 10 ? '<p class="small">⚠ القدرة أكبر من ¼ W: إذا كانت مقاومة معمل عادية فستحتاج قدرة مقننة أعلى.</p>' : "") +
      '<span class="src">المرجع: <a href="units/unit-02.html">الوحدة 2</a> و<a href="units/unit-04.html">الوحدة 4</a> · <a href="tools.html#ohm">حاسبة أوم والقدرة</a></span>';
  }

  /* ---------- answer rendering ---------- */
  function sub(s) { return String(s).replace(/_([A-Za-z0-9]+)/g, "<sub>$1</sub>"); }
  function renderEntry(d, others) {
    var html = "<h4>" + d.q + "</h4><p>" + d.a + "</p>" + (d.eq ? '<div class="eq">' + sub(d.eq) + "</div>" : "") +
      '<span class="src">للاستزادة: <a href="' + d.u + '">' + pageName(d.u) + "</a></span>";
    if (others && others.length) {
      html += '<div class="also">' + others.map(function (o) { return '<button type="button" class="chip" data-ask="' + o.q.replace(/"/g, "&quot;") + '">' + o.q + "</button>"; }).join("") + "</div>";
    }
    return html;
  }
  function pageName(u) {
    var m1 = u.match(/unit-0(\d)/), m2 = u.match(/lab-0(\d)/);
    if (m1) return "الوحدة " + m1[1]; if (m2) return "التجربة " + m2[1];
    return { "safety.html": "صفحة السلامة", "ai.html": "صفحة الذكاء الاصطناعي", "plan.html": "خريطة التغطية" }[u] || "الصفحة";
  }
  function answer(q) {
    var r = rank(q);
    var num = solveNumeric(q, r.cs);
    if (num) return num;
    var top = r.list[0];
    if (!top || top.s < 3) {
      var near = r.list.filter(function (x) { return x.s > 0; }).slice(0, 3).map(function (x) { return x.d; });
      return "<h4>لم أجد إجابة دقيقة لسؤالك</h4><p>أجيب عن أسئلة مقرر هندسة كهربائية (1): المفاهيم، أوم، كيرشوف، القدرة، المقسّمات، طرق التحليل والنظريات، والقياس والسلامة. جرّب صياغة أخرى أو كلمة مفتاحية مثل «ثفنن» أو «مقسم الجهد».</p>" +
        (near.length ? '<div class="also">' + near.map(function (o) { return '<button type="button" class="chip" data-ask="' + o.q.replace(/"/g, "&quot;") + '">' + o.q + "</button>"; }).join("") + "</div>" : "");
    }
    var others = r.list.slice(1, 4).filter(function (x) { return x.s >= Math.max(3, top.s * 0.6); }).map(function (x) { return x.d; });
    return renderEntry(top.d, others);
  }
  window.AskEngine = { answer: answer, norm: norm, rank: rank, extract: extractQuantities };

  /* ---------- chat UI ---------- */
  var chat = document.querySelector("[data-chat]"), form = document.querySelector("[data-ask-form]");
  if (!chat || !form) return;
  var input = form.querySelector("input");
  function push(html, who) {
    var d = document.createElement("div");
    d.className = "msg " + who;
    d.innerHTML = html;
    chat.appendChild(d);
    if (M && !(EE.reduced && EE.reduced())) M.animate(d, { opacity: [0, 1], y: [10, 0] }, { duration: 0.28 });
    d.scrollIntoView({ behavior: EE.reduced && EE.reduced() ? "auto" : "smooth", block: "nearest" });
    return d;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ask(q) {
    q = String(q || "").trim();
    if (!q) return;
    push(esc(q), "user");
    var typing = push('<span class="typing" aria-label="يكتب"><i></i><i></i><i></i></span>', "bot");
    setTimeout(function () { typing.innerHTML = answer(q); }, EE.reduced && EE.reduced() ? 0 : 380);
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); input.value = ""; input.focus(); });
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-ask]"); if (b) { ask(b.getAttribute("data-ask")); } });
  var param = new URLSearchParams(location.search).get("q");
  if (param) ask(param);
})();
