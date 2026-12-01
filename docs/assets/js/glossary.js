/* glossary.js — renders the bilingual glossary with instant search (Arabic-normalised). */
(function () {
  "use strict";
  var G = window.GLOSSARY || [], list = document.querySelector("[data-gloss]"), input = document.querySelector("[data-gloss-search]"), count = document.querySelector("[data-gloss-count]");
  if (!list) return;
  function norm(s) {
    return String(s).toLowerCase().replace(/[ً-ٰٟـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
  }
  function sub(s) { return String(s).replace(/_([A-Za-z0-9]+)/g, "<sub>$1</sub>"); }
  var items = G.slice().sort(function (a, b) { return a.ar.localeCompare(b.ar, "ar"); }).map(function (g) {
    var el = document.createElement("article");
    el.className = "gloss";
    el.innerHTML = "<h3><span>" + g.ar + '</span><span class="en">' + g.en + "</span></h3><p>" + g.d + "</p>" +
      '<div class="meta">' + (g.sym ? 'الرمز: <span class="m">' + sub(g.sym) + "</span> · " : "") + (g.unit ? "الوحدة: " + g.unit + " · " : "") +
      '<a href="units/' + g.u + '.html">الوحدة ' + parseInt(g.u.slice(5), 10) + "</a></div>";
    list.appendChild(el);
    return { el: el, key: norm(g.ar + " " + g.en + " " + g.sym + " " + g.d) };
  });
  function filter() {
    var q = norm(input.value.trim()), n = 0;
    items.forEach(function (it) { var show = !q || it.key.indexOf(q) > -1; it.el.hidden = !show; if (show) n++; });
    count.textContent = n + " مصطلحاً";
  }
  input.addEventListener("input", filter);
  filter();
})();
