#!/usr/bin/env python3
"""Static site builder for the EIMM 111 learning site.

Reads page fragments from _build/pages/, wraps them in the shared layout and
writes finished HTML into site/. Course structure (units, labs, plan mapping)
lives in course.json so the coverage map, navigation and page headers always
agree. Run:  python3 _build/build.py
"""
import hashlib
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE = os.path.join(ROOT, "site")
PAGES = os.path.join(HERE, "pages")

COURSE = json.load(open(os.path.join(HERE, "course.json"), encoding="utf-8"))
CFG = json.load(open(os.path.join(HERE, "site.json"), encoding="utf-8"))
C = COURSE["course"]
UNITS = COURSE["units"]
LABS = COURSE["labs"]
UNIT_BY_ID = {u["id"]: u for u in UNITS}
LAB_BY_ID = {l["id"]: l for l in LABS}

AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def num(i):
    """Unit/lab number as written in the UI (Western digits keep equations consistent)."""
    return str(i)


ICONS = {
    "home": "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
    "map": "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
    "book": "M4 19V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14M8 7h8M8 11h5",
    "flask": "M9 3h6M10 3v6l-5.6 9.6A1.6 1.6 0 0 0 5.8 21h12.4a1.6 1.6 0 0 0 1.4-2.4L14 9V3M7.2 15h9.6",
    "calc": "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 6h8v4H8zM8.5 14h.01M12 14h.01M15.5 14h.01M8.5 18h.01M12 18h.01M15.5 18h.01",
    "chat": "M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.4-5.4A8.5 8.5 0 1 1 21 12zM8 10.5h8M8 14h5",
    "quiz": "M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    "shield": "M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6zM12 8v5M12 16h.01",
    "glossary": "M4 5h16M4 10h16M4 15h10M4 20h7",
    "ai": "M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
    "info": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16v-5M12 8h.01",
    "menu": "M4 7h16M4 12h16M4 17h16",
    "close": "M6 6l12 12M18 6L6 18",
    "moon": "M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z",
    "sun": "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    "arrow-left": "M19 12H5M11 6l-6 6 6 6",
    "arrow-right": "M5 12h14M13 6l6 6-6 6",
    "bolt": "M13 2L4 14h7l-1 8 9-12h-7z",
    "check": "M5 12l5 5L20 7",
    "target": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
    "tool": "M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.5-.5-.5-2.5z",
    "steps": "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
    "source": "M4 4h11l5 5v11H4zM15 4v5h5M8 13h8M8 17h5",
}


def icon(name, cls="ico"):
    d = ICONS[name]
    return (f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            f'<path d="{d}"/></svg>')


NAV = [
    ("index.html", "home", "الرئيسية"),
    ("plan.html", "map", "خريطة الخطة"),
    ("index.html#units", "book", "الوحدات"),
    ("index.html#labs", "flask", "المعمل الافتراضي"),
    ("tools.html", "calc", "الحاسبات"),
    ("ask.html", "chat", "اسأل المدرّب"),
    ("quiz.html", "quiz", "الاختبار الشامل"),
    ("safety.html", "shield", "السلامة"),
    ("glossary.html", "glossary", "المصطلحات"),
    ("ai.html", "ai", "الذكاء الاصطناعي"),
    ("about.html", "info", "عن المشروع"),
]
TABBAR = [
    ("index.html", "home", "الرئيسية"),
    ("index.html#units", "book", "الوحدات"),
    ("index.html#labs", "flask", "المعمل"),
    ("ask.html", "chat", "اسأل"),
    ("quiz.html", "quiz", "اختبر"),
]


def esc(s):
    return html.escape(s, quote=True)


def pending(value, label):
    if value:
        return esc(value)
    return f'<span class="pending">[{label}]</span>'


def logo_svg():
    return ('<svg class="logo" viewBox="0 0 40 40" aria-hidden="true">'
            '<rect x="1.5" y="1.5" width="37" height="37" rx="10" class="logo-bg"/>'
            '<path d="M8 20h6M26 20h6" class="logo-wire"/>'
            '<rect x="14" y="16" width="12" height="8" rx="1" class="logo-res"/>'
            '<circle cx="8" cy="20" r="2.2" class="logo-node"/><circle cx="32" cy="20" r="2.2" class="logo-node"/>'
            '</svg>')


def header(root, active):
    links = []
    for href, ic, label in NAV:
        cur = ' aria-current="page"' if href == active else ""
        links.append(f'<a href="{root}{href}"{cur}>{icon(ic)}<span>{label}</span></a>')
    unit_links = "".join(
        f'<a href="{root}units/{u["id"]}.html"><b>{num(i + 1)}</b>{esc(u["title"])}</a>'
        for i, u in enumerate(UNITS))
    lab_links = "".join(
        f'<a href="{root}lab/{l["id"]}.html"><b>{num(i + 1)}</b>{esc(l["title"])}</a>'
        for i, l in enumerate(LABS))
    cur_attr = ' aria-current="page"'
    tabs = "".join(
        f'<a href="{root}{h}"{cur_attr if h == active else ""}>{icon(ic)}<span>{lb}</span></a>'
        for h, ic, lb in TABBAR)
    return f'''<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="{root}index.html" aria-label="الصفحة الرئيسية — {esc(C["name"])}">
      {logo_svg()}
      <span class="brand-text"><b>{esc(C["name"])}</b><small dir="ltr">{esc(C["code"])}</small></span>
    </a>
    <nav class="top-nav" aria-label="التنقل الرئيسي">
      <a href="{root}plan.html">خريطة الخطة</a>
      <a href="{root}index.html#units">الوحدات</a>
      <a href="{root}index.html#labs">المعمل</a>
      <a href="{root}tools.html">الحاسبات</a>
      <a href="{root}ask.html">اسأل المدرّب</a>
      <a href="{root}quiz.html">الاختبار</a>
    </nav>
    <div class="header-actions">
      <button class="icon-btn" type="button" data-theme-toggle aria-label="تبديل الوضع الليلي/النهاري">{icon("moon", "ico ico-moon")}{icon("sun", "ico ico-sun")}</button>
      <button class="icon-btn" type="button" data-menu-open aria-label="فتح القائمة" aria-controls="drawer" aria-expanded="false">{icon("menu")}</button>
    </div>
  </div>
  <div class="progress-line" aria-hidden="true"><span data-progress-line></span></div>
</header>
<div class="drawer-backdrop" data-menu-close hidden></div>
<aside class="drawer" id="drawer" aria-label="القائمة الكاملة" hidden>
  <div class="drawer-head"><b>القائمة</b><button class="icon-btn" type="button" data-menu-close aria-label="إغلاق القائمة">{icon("close")}</button></div>
  <nav class="drawer-nav">{"".join(links)}</nav>
  <h3 class="drawer-title">الوحدات النظرية</h3>
  <nav class="drawer-list">{unit_links}</nav>
  <h3 class="drawer-title">التجارب العملية</h3>
  <nav class="drawer-list">{lab_links}</nav>
</aside>
<nav class="tabbar" aria-label="تنقل سريع">{tabs}</nav>'''


def footer(root):
    name = pending(CFG["student_name"], "الاسم الكامل")
    sid = pending(CFG["student_id"], "الرقم التدريبي")
    return f'''<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <div class="brand footer-brand">{logo_svg()}<span class="brand-text"><b>{esc(C["name"])}</b><small dir="ltr">{esc(C["code"])} · {esc(C["code_ar"])}</small></span></div>
      <p class="muted">موقع تعليمي تفاعلي لمقرر {esc(C["name"])} — تخصص {esc(C["specialization"])}، قسم {esc(C["department"])}. المحتوى مبني على وصف المقرر في الخطة التدريبية المعتمدة.</p>
    </div>
    <div>
      <h3>إعداد المتدرب</h3>
      <ul class="kv">
        <li><span>الاسم</span><b>{name}</b></li>
        <li><span>الرقم التدريبي</span><b dir="ltr">{sid}</b></li>
        <li><span>الكلية</span><b>{esc(CFG["college"])}</b></li>
      </ul>
    </div>
    <div>
      <h3>روابط</h3>
      <ul class="footer-links">
        <li><a href="{root}plan.html">خريطة تغطية الخطة</a></li>
        <li><a href="{root}ai.html">كيف بُني الموقع بالذكاء الاصطناعي</a></li>
        <li><a href="{root}safety.html">السلامة الكهربائية</a></li>
        <li><a href="{root}about.html">عن المشروع والمصادر</a></li>
      </ul>
    </div>
  </div>
  <div class="wrap footer-note">{esc(CFG["competition"])} — {esc(CFG["year_hijri"])}</div>
</footer>'''


def unit_header(root, uid):
    i = next(k for k, u in enumerate(UNITS) if u["id"] == uid)
    u = UNITS[i]
    objs = "".join(f"<li>{esc(o)}</li>" for o in u["objectives"])
    labs = "".join(
        f'<a class="chip chip-lab" href="{root}lab/{lid}.html">{icon("flask")}تجربة {num(LABS.index(LAB_BY_ID[lid]) + 1)}: {esc(LAB_BY_ID[lid]["short"])}</a>'
        for lid in u["labs"])
    return f'''<section class="page-hero unit-hero">
  <div class="wrap">
    <nav class="crumbs" aria-label="مسار التنقل"><a href="{root}index.html">الرئيسية</a><span>/</span><a href="{root}index.html#units">الوحدات</a><span>/</span><span aria-current="page">الوحدة {num(i + 1)}</span></nav>
    <p class="eyebrow">الوحدة {num(i + 1)} من {num(len(UNITS))} · نظري</p>
    <h1>{esc(u["title"])}</h1>
    <p class="plan-quote">{icon("map")}<span>من وصف المقرر في الخطة: «{esc(u["plan_phrase"])}»</span></p>
    <div class="chips">{labs}</div>
  </div>
</section>
<div class="wrap content">
<section class="block reveal" id="objectives">
  <h2 class="block-title">{icon("target")}أهداف الوحدة</h2>
  <p class="muted small">صيغت الأهداف بمعنى وصف المقرر في الخطة التدريبية (ص {C["plan_page"]}).</p>
  <ol class="objectives">{objs}</ol>
</section>'''


def lab_header(root, lid):
    i = next(k for k, l in enumerate(LABS) if l["id"] == lid)
    l = LABS[i]
    units = "".join(
        f'<a class="chip" href="{root}units/{uid}.html">{icon("book")}الوحدة {num(UNITS.index(UNIT_BY_ID[uid]) + 1)}: {esc(UNIT_BY_ID[uid]["short"])}</a>'
        for uid in l["units"])
    return f'''<section class="page-hero lab-hero">
  <div class="wrap">
    <nav class="crumbs" aria-label="مسار التنقل"><a href="{root}index.html">الرئيسية</a><span>/</span><a href="{root}index.html#labs">المعمل</a><span>/</span><span aria-current="page">التجربة {num(i + 1)}</span></nav>
    <p class="eyebrow">التجربة {num(i + 1)} من {num(len(LABS))} · عملي (معمل افتراضي)</p>
    <h1>{esc(l["title"])}</h1>
    <div class="chips">{units}</div>
  </div>
</section>
<div class="wrap content">
<section class="block reveal" id="goal">
  <h2 class="block-title">{icon("target")}هدف التجربة والجدارة</h2>
  <p><b>الجدارة المستهدفة:</b> {esc(l["competency"])}</p>
  <p class="muted small">الجدارة مشتقة من نص وصف المقرر: «وتحقيقها عملياً من خلال توصيل المقاومات بطرق مختلفة وعمل القياسات اللازمة».</p>
</section>'''


def prevnext(root, kind, cur_id):
    seq = UNITS if kind == "unit" else LABS
    folder = "units" if kind == "unit" else "lab"
    word = "الوحدة" if kind == "unit" else "التجربة"
    i = next(k for k, x in enumerate(seq) if x["id"] == cur_id)
    out = ['<nav class="prevnext wrap" aria-label="التنقل بين الصفحات">']
    if i > 0:
        p = seq[i - 1]
        out.append(f'<a class="pn pn-prev" href="{root}{folder}/{p["id"]}.html">{icon("arrow-right")}<span><small>{word} السابقة</small>{esc(p["title"])}</span></a>')
    else:
        out.append("<span></span>")
    if i < len(seq) - 1:
        n = seq[i + 1]
        out.append(f'<a class="pn pn-next" href="{root}{folder}/{n["id"]}.html"><span><small>{word} التالية</small>{esc(n["title"])}</span>{icon("arrow-left")}</a>')
    elif kind == "unit":
        out.append(f'<a class="pn pn-next" href="{root}quiz.html"><span><small>بعد آخر وحدة</small>الاختبار الشامل</span>{icon("arrow-left")}</a>')
    else:
        out.append(f'<a class="pn pn-next" href="{root}quiz.html"><span><small>بعد آخر تجربة</small>الاختبار الشامل</span>{icon("arrow-left")}</a>')
    out.append("</nav>")
    return "".join(out)


UNIT_ICONS = {
    "atom": '<circle cx="24" cy="24" r="3.5"/><ellipse cx="24" cy="24" rx="17" ry="6.5"/><ellipse cx="24" cy="24" rx="17" ry="6.5" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="17" ry="6.5" transform="rotate(-60 24 24)"/>',
    "ohm": '<path d="M12 36h7v-4.5a11 11 0 1 1 10 0V36h7"/>',
    "node": '<path d="M6 24h36M24 24V8M24 24v16"/><circle cx="24" cy="24" r="3.5" class="fill"/>',
    "power": '<path d="M26 5L12 27h11l-2 16 15-24H25z"/>',
    "divider": '<path d="M24 4v6M24 38v6"/><rect x="18" y="10" width="12" height="11" rx="1"/><rect x="18" y="27" width="12" height="11" rx="1"/><path d="M30 24h12"/><circle cx="24" cy="24" r="2.5" class="fill"/>',
    "mesh": '<rect x="6" y="10" width="36" height="28" rx="2"/><path d="M24 10v28"/><path d="M12 20a5 5 0 1 1 5 5M31 20a5 5 0 1 1 5 5"/>',
    "theorem": '<path d="M6 16h10M32 16h10M6 32h36"/><rect x="16" y="11" width="16" height="10" rx="1"/><path d="M42 16v16M6 16v4M6 28v4"/><circle cx="6" cy="24" r="4"/>',
}


def unit_cards(root):
    out = []
    for i, u in enumerate(UNITS):
        labs = " · ".join(f"تجربة {LABS.index(LAB_BY_ID[l]) + 1}" for l in u["labs"])
        out.append(f'''<a class="card unit-card stagger-item" href="{root}units/{u["id"]}.html" data-unit="{u["id"]}">
  <span class="card-num">{num(i + 1)}</span>
  <svg class="card-ico" viewBox="0 0 48 48" aria-hidden="true">{UNIT_ICONS[u["icon"]]}</svg>
  <h3>{esc(u["title"])}</h3>
  <p>{len(u["objectives"])} أهداف · {labs}</p>
  <span class="card-progress" aria-hidden="true"><span data-unit-progress="{u["id"]}"></span></span>
  <span class="card-status" data-unit-status="{u["id"]}"></span>
</a>''')
    return "\n".join(out)


def lab_cards(root):
    out = []
    for i, l in enumerate(LABS):
        units = " · ".join(f"الوحدة {UNITS.index(UNIT_BY_ID[x]) + 1}" for x in l["units"])
        out.append(f'''<a class="card lab-card stagger-item" href="{root}lab/{l["id"]}.html" data-lab="{l["id"]}">
  <span class="card-num lab">{num(i + 1)}</span>
  <h3>{esc(l["title"])}</h3>
  <p>{units}</p>
  <span class="card-status" data-lab-status="{l["id"]}"></span>
</a>''')
    return "\n".join(out)


def coverage_table(root):
    rows = []
    for i, u in enumerate(UNITS):
        labs = "<br>".join(
            f'<a href="{root}lab/{l}.html">تجربة {LABS.index(LAB_BY_ID[l]) + 1}: {esc(LAB_BY_ID[l]["short"])}</a>' for l in u["labs"])
        rows.append(f'''<tr>
  <td data-th="عبارة الخطة">«{esc(u["plan_phrase"])}»</td>
  <td data-th="الصفحة النظرية"><a href="{root}units/{u["id"]}.html"><b>الوحدة {num(i + 1)}:</b> {esc(u["title"])}</a></td>
  <td data-th="التفاعل">جرّب بنفسك + مثال محلول خطوة بخطوة</td>
  <td data-th="المعمل الافتراضي">{labs}</td>
  <td data-th="الاختبار"><a href="{root}units/{u["id"]}.html#quiz">اختبار الوحدة (5 أسئلة)</a></td>
  <td data-th="الحالة"><span class="ok-badge">{icon("check")}مغطّى</span></td>
</tr>''')
    return "\n".join(rows)


def lab_coverage_table(root):
    rows = []
    for i, l in enumerate(LABS):
        units = "، ".join(f'<a href="{root}units/{u}.html">الوحدة {UNITS.index(UNIT_BY_ID[u]) + 1}</a>' for u in l["units"])
        rows.append(f'''<tr>
  <td data-th="التجربة"><a href="{root}lab/{l["id"]}.html"><b>{num(i + 1)}.</b> {esc(l["title"])}</a></td>
  <td data-th="الجدارة">{esc(l["competency"])}</td>
  <td data-th="الوحدات">{units}</td>
  <td data-th="الحالة"><span class="ok-badge">{icon("check")}مغطّى</span></td>
</tr>''')
    return "\n".join(rows)


def equipment_list():
    return "".join(f"<li>{esc(e)}</li>" for e in C["equipment"])


LAYOUT = '''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0b1220" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f5f7fb" media="(prefers-color-scheme: light)">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<link rel="icon" href="{root}assets/img/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="{root}manifest.webmanifest">
<link rel="preload" href="{root}assets/fonts/plex-arabic-arabic-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{root}assets/css/fonts.css">
<link rel="stylesheet" href="{root}assets/css/main.css">
<script>(function(){{var t;try{{t=localStorage.getItem("theme")}}catch(e){{}}if(t!=="light"&&t!=="dark"){{t=window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}}document.documentElement.setAttribute("data-theme",t);document.documentElement.classList.add("js")}})();</script>
</head>
<body class="page-{section}" data-root="{root}" data-page="{page_id}">
{header}
<main id="main" tabindex="-1">
{content}
</main>
{prevnext}
{footer}
{scripts}
</body>
</html>
'''

SCRIPT_MAP = {
    "anime": "assets/vendor/anime.umd.min.js",
    "motion": "assets/vendor/motion.js",
    "core": "assets/js/core.js",
    "calc": "assets/js/calc.js",
    "circuit": "assets/js/circuit.js",
    "hero": "assets/js/hero.js",
    "widgets": "assets/js/widgets.js",
    "sims": "assets/js/sims.js",
    "quiz": "assets/js/quiz.js",
    "quiz-data": "assets/data/quiz.js",
    "ask": "assets/js/ask.js",
    "ask-data": "assets/data/ask.js",
    "glossary-data": "assets/data/glossary.js",
    "glossary": "assets/js/glossary.js",
    "tools": "assets/js/tools.js",
}
BASE_SCRIPTS = ["anime", "motion", "core"]


def render_page(src_path):
    rel = os.path.relpath(src_path, PAGES)
    raw = open(src_path, encoding="utf-8").read()
    m = re.match(r"\s*<!--(\{.*?\})-->\s*", raw, re.S)
    if not m:
        sys.exit(f"missing front matter: {rel}")
    meta = json.loads(m.group(1))
    body = raw[m.end():]
    depth = rel.count(os.sep)
    root = "../" * depth
    page_id = meta.get("id", os.path.splitext(os.path.basename(rel))[0])

    repl = {
        "{{root}}": root,
        "{{UNIT_CARDS}}": lambda: unit_cards(root),
        "{{LAB_CARDS}}": lambda: lab_cards(root),
        "{{COVERAGE_TABLE}}": lambda: coverage_table(root),
        "{{LAB_COVERAGE_TABLE}}": lambda: lab_coverage_table(root),
        "{{EQUIPMENT}}": equipment_list,
        "{{UNIT_HEADER}}": lambda: unit_header(root, page_id),
        "{{LAB_HEADER}}": lambda: lab_header(root, page_id),
        "{{COURSE_NAME}}": lambda: esc(C["name"]),
        "{{COURSE_CODE}}": lambda: esc(C["code"]),
        "{{COURSE_CODE_AR}}": lambda: esc(C["code_ar"]),
        "{{COURSE_DESC}}": lambda: esc(C["description"]),
        "{{SPECIALIZATION}}": lambda: esc(C["specialization"]),
        "{{PLAN_TITLE}}": lambda: esc(C["plan_title"]),
        "{{STUDENT_NAME}}": lambda: pending(CFG["student_name"], "الاسم الكامل"),
        "{{STUDENT_ID}}": lambda: pending(CFG["student_id"], "الرقم التدريبي"),
        "{{COLLEGE}}": lambda: esc(CFG["college"]),
        "{{UNITS_COUNT}}": lambda: str(len(UNITS)),
        "{{LABS_COUNT}}": lambda: str(len(LABS)),
    }
    for k, v in repl.items():
        if k in body:
            body = body.replace(k, v if isinstance(v, str) else v())
    body = re.sub(r'\{\{icon:([a-z-]+)\}\}', lambda mm: icon(mm.group(1)), body)
    leftover = re.findall(r"\{\{[^}]+\}\}", body)
    if leftover:
        sys.exit(f"unresolved placeholders in {rel}: {leftover}")

    section = meta.get("section", page_id)
    pn = ""
    if section == "units":
        pn = prevnext(root, "unit", page_id)
    elif section == "labs":
        pn = prevnext(root, "lab", page_id)

    scripts = BASE_SCRIPTS + meta.get("scripts", [])
    tags = "\n".join(f'<script src="{root}{SCRIPT_MAP[s]}" defer></script>' for s in scripts)
    active = meta.get("active", os.path.basename(rel) if depth == 0 else "")
    title = meta["title"]
    full_title = title if page_id == "index" else f"{title} | {C['name']}"
    out = LAYOUT.format(
        title=esc(full_title), desc=esc(meta.get("desc", "")), root=root, section=section,
        page_id=page_id, header=header(root, active), content=body.strip(), prevnext=pn,
        footer=footer(root), scripts=tags)
    dest = os.path.join(SITE, rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)
    return rel


def write_sw(built):
    files = []
    for dirpath, _, names in os.walk(SITE):
        for n in names:
            if n.startswith(".") or n == "sw.js":
                continue
            p = os.path.relpath(os.path.join(dirpath, n), SITE).replace(os.sep, "/")
            if p.endswith((".md",)):
                continue
            files.append(p)
    files.sort()
    h = hashlib.sha1()
    for f in files:
        h.update(f.encode())
        h.update(open(os.path.join(SITE, f), "rb").read())
    version = h.hexdigest()[:10]
    tpl = open(os.path.join(HERE, "sw.template.js"), encoding="utf-8").read()
    sw = tpl.replace("__VERSION__", version).replace("__FILES__", json.dumps(["./"] + files, ensure_ascii=False, indent=1))
    open(os.path.join(SITE, "sw.js"), "w", encoding="utf-8").write(sw)
    return version, len(files)


def main():
    built = []
    for dirpath, _, names in os.walk(PAGES):
        for n in sorted(names):
            if n.endswith(".html"):
                built.append(render_page(os.path.join(dirpath, n)))
    # every unit and lab in course.json must have a page
    missing = [f"units/{u['id']}.html" for u in UNITS if f"units/{u['id']}.html" not in built]
    missing += [f"lab/{l['id']}.html" for l in LABS if f"lab/{l['id']}.html" not in built]
    if missing:
        print("WARNING missing pages:", missing)
    version, n = write_sw(built)
    print(f"built {len(built)} pages; sw cache {version} ({n} files)")
    if not CFG["student_name"] or not CFG["student_id"]:
        print("NOTE: student name / training ID still empty in _build/site.json")


if __name__ == "__main__":
    main()
