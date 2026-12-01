import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import QRCode from "qrcode";
import { getLength } from "@remotion/paths";
import { C, Q, F, FACTS, FONT, MONO, tw, rise, pop, L, Charges, drawPath, Logo, Phone, BACK, EASE_IO, card, sceneFade } from "./lib";

const V = Q.V_voltage, I = Q.I_current, R = Q.R_resistance;
const Eq: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ children, size = 60, style }) => (
  <div dir="ltr" style={{ fontFamily: MONO, fontSize: size, fontWeight: 700, color: C.text, direction: "ltr", unicodeBidi: "isolate", ...style }}>{children}</div>
);
const Title: React.FC<{ f: number; kicker: string; title: React.ReactNode; top?: number }> = ({ f, kicker, title, top = 150 }) => (
  <div style={{ position: "absolute", top, right: 96, left: 96 }}>
    <div style={{ fontSize: 34, color: C.brand_2, fontWeight: 500, ...rise(f, 2) }}>{kicker}</div>
    <div style={{ fontSize: 80, fontWeight: 700, color: C.text, marginTop: 4, ...rise(f, 6) }}>{title}</div>
  </div>
);

/* =========================================================
   S4 — Worked examples (255 f): real unit-3 page in a phone,
   KCL equation solved step by step, 248 tests counter.
   ========================================================= */
export const S4Examples: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const sw = 560, sh = sw * (1688 / 780);
  const scroll = tw(f, 34, 92, 0, sh * 0.93, EASE_IO);
  const tests = Math.round(tw(f, 190, 222) * FACTS.automated_tests);
  const Iin = <span style={{ color: I }}>ΣI<sub style={{ fontSize: "0.55em" }}>in</sub></span>;
  const Iout = <span style={{ color: I }}>ΣI<sub style={{ fontSize: "0.55em" }}>out</sub></span>;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", opacity: sceneFade(f, dur) }}>
      <Title f={f} kicker="الوحدة 3 · قوانين كيرشوف" title={<>حلول <span style={{ color: C.brand }}>خطوة بخطوة</span></>} />
      <div style={{ position: "absolute", top: 400, left: (1080 - sw - 28) / 2, transform: `translateY(${tw(f, 0, 22, 700, 0)}px)` }}>
        <Phone width={sw}>
          <div style={{ transform: `translateY(${-scroll}px)` }}>
            {[0, 1, 2].map((i) => <Img key={i} src={staticFile(`shots/units_unit-03-${i}.png`)} style={{ width: sw, height: sh, display: "block" }} />)}
          </div>
        </Phone>
      </div>
      <div style={{ position: "absolute", top: 1290, right: 96, left: 96, padding: "34px 44px", ...card, background: `${C.surface_2}f4`, borderColor: C.line_strong, ...rise(f, 92, 60) }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, alignItems: "center" }}>
          <Eq style={rise(f, 98, 20)}>{Iin} = {Iout}</Eq>
          <Eq style={rise(f, 124, 20)}><span style={{ color: I }}>5 A</span> = <span style={{ color: I }}>2 A</span> + <span style={{ color: I }}>3 A</span></Eq>
          <Eq style={{ ...rise(f, 152, 20), display: "flex", alignItems: "center", gap: 22 }}>
            <span style={{ color: I }}>5 A</span> = <span style={{ color: I }}>5 A</span>
            <span style={{ color: C.ok, display: "inline-block", ...pop(f, 160) }}>✓</span>
          </Eq>
        </div>
      </div>
      <div style={{ position: "absolute", top: 1680, width: "100%", display: "flex", justifyContent: "center", ...pop(f, 186) }}>
        <div style={{ padding: "14px 34px", borderRadius: 999, background: `${C.ok}1f`, border: `2px solid ${C.ok}`, color: C.ok, fontSize: 40, fontWeight: 700 }}>
          ✓ <L>{tests}</L> اختباراً آلياً
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =========================================================
   S5 — Virtual lab (330 f): live current, voltage slider,
   ammeter misconnected in parallel -> short (climax on beat),
   then corrected.
   ========================================================= */
const LOOP5 = "M200 1050 V720 H880 V1340 H200 Z";
const BRANCH = "M380 720 V560 H700 V720";
const SHORT_LOOP = "M200 1050 V720 H380 V560 H700 V720 H880 V1340 H200 Z";
export const S5Lab: React.FC<{ dur: number; climax: number }> = ({ dur, climax }) => {
  const f = useCurrentFrame();
  const draw = tw(f, 0, 30, 0, 1, EASE_IO);
  const E = 3 + 6 * tw(f, 40, 100, 0, 1, EASE_IO);
  const toPar = tw(f, 108, 138, 0, 1, EASE_IO);
  const back = tw(f, 238, 266, 0, 1, EASE_IO);
  const par = toPar - back; // 0 = series, 1 = parallel
  const shorted = f >= climax && f < 240;
  const fixed = f >= 266;
  const flash = shorted ? Math.max(tw(f, climax, climax + 4) - tw(f, climax + 5, climax + 10), tw(f, climax + 12, climax + 16) - tw(f, climax + 17, climax + 24)) : 0;
  const shake = shorted && f < climax + 20 ? Math.sin(f * 2.7) * 2 : 0;
  const mA = E; // 1 kΩ -> mA = volts
  // ammeter position: series (right wire) -> parallel (branch over resistor)
  const ax = 880 + (540 - 880) * par, ay = 1050 + (560 - 1050) * par - Math.sin(par * Math.PI) * 120;
  // cumulative charge travel: speed ∝ current
  let travel = 0;
  for (let k = 12; k < f; k++) travel += k >= climax && k < 240 ? 26 : 1.5 * (3 + 6 * tw(k, 40, 100, 0, 1, EASE_IO));
  const banner = shorted ? tw(f, climax + 6, climax + 18) : 0;
  const okBanner = tw(f, 268, 280);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", opacity: sceneFade(f, dur), transform: `translateX(${shake}px)` }}>
      <Title f={f} kicker={`التجربة 1 من ${FACTS.labs} · القياسات بالملتيميتر`} title="المعمل الافتراضي" />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <path d={LOOP5} fill="none" stroke={C.wire} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" {...drawPath(LOOP5, draw)} />
        <path d={BRANCH} fill="none" stroke={shorted ? C.bad : C.wire} strokeWidth={8} strokeLinejoin="round" strokeDasharray={par > 0.05 && !shorted ? "18 14" : undefined} opacity={Math.min(1, par * 2)} />
        {f > 12 && <Charges d={shorted ? SHORT_LOOP : LOOP5} t={travel} count={shorted ? 26 : 20} r={9} color={shorted ? C.bad : I} opacity={tw(f, 12, 22)} />}
                {/* source */}
        <g opacity={tw(f, 14, 24)}>
          <rect x={150} y={1025} width={100} height={50} fill={C.bg} />
          <line x1={155} y1={1034} x2={245} y2={1034} stroke={C.component} strokeWidth={8} strokeLinecap="round" />
          <line x1={175} y1={1066} x2={225} y2={1066} stroke={C.component} strokeWidth={8} strokeLinecap="round" />
          <text x={135} y={1062} fill={V} fontSize={46} fontWeight={700} textAnchor="end" fontFamily={FONT} direction="ltr">{`${E.toFixed(1)} V`}</text>
        </g>
        {/* resistor */}
        <g opacity={tw(f, 17, 27)}>
          <rect x={440} y={690} width={200} height={60} rx={6} fill={C.bg} stroke={R} strokeWidth={8} style={{ filter: shorted ? "none" : undefined }} />
          <text x={540} y={800} fill={R} fontSize={44} fontWeight={700} textAnchor="middle" fontFamily={FONT} direction="ltr">1 kΩ</text>
        </g>
        {/* ammeter */}
        <g opacity={tw(f, 20, 30)} transform={`translate(${ax} ${ay})`}>
          <circle r={64} fill={shorted ? "#3a1016" : C.bg} stroke={shorted ? C.bad : I} strokeWidth={8} style={{ filter: shorted ? `drop-shadow(0 0 18px ${C.bad})` : undefined }} />
          <text y={20} fill={shorted ? C.bad : I} fontSize={58} fontWeight={700} textAnchor="middle" fontFamily={FONT}>A</text>
        </g>
      </svg>
      {/* meter LCD + slider */}
      <div style={{ position: "absolute", top: 1420, right: 96, left: 96, display: "flex", gap: 28, alignItems: "center", ...rise(f, 26), opacity: tw(f, 26, 40) * (shorted ? 1 - tw(f, climax, climax + 5) : 1) }}>
        <div dir="ltr" style={{ padding: "18px 30px", borderRadius: 18, background: C.lcd_bg, border: `3px solid ${C.line_strong}`, fontFamily: MONO, fontSize: 52, fontWeight: 700, color: C.lcd_text, minWidth: 380, textAlign: "center" }}>
          {par > 0.5 && f >= climax && !fixed ? "OL" : `I = ${mA.toFixed(2)} mA`}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 30, color: C.muted, marginBottom: 12 }}>جهد المصدر <L style={{ color: V, fontWeight: 700 }}>E</L></div>
          <div style={{ position: "relative", height: 14, borderRadius: 7, background: C.line }}>
            <div dir="ltr" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${((E - 0) / 12) * 100}%`, borderRadius: 7, background: V }} />
            <div style={{ position: "absolute", top: -13, left: `calc(${(E / 12) * 100}% - 20px)`, width: 40, height: 40, borderRadius: 20, background: C.text, boxShadow: `0 0 0 6px ${V}44` }} />
          </div>
        </div>
      </div>
      {/* warning banner (real text from lab-01) */}
      <div style={{ position: "absolute", top: 1420, right: 96, left: 96, padding: "28px 36px", ...card, background: "#2a0d12", borderColor: C.bad, opacity: banner, transform: `translateY(${(1 - banner) * 60}px)` }}>
        <div style={{ fontSize: 50, fontWeight: 700, color: C.bad }}>⚠ خطأ خطير</div>
        <div style={{ fontSize: 38, color: C.text, marginTop: 8, lineHeight: 1.5 }}>الأميتر على التوازي يعمل كـ<b>قصر</b>، ويحرق مصهر الجهاز.</div>
        <div style={{ fontSize: 34, color: C.text_2, marginTop: 6 }}>افصل فوراً، ووصّل الأميتر على التوالي.</div>
      </div>
      {/* corrected */}
      <div style={{ position: "absolute", top: 1585, width: "100%", display: "flex", justifyContent: "center", opacity: okBanner, transform: `scale(${0.8 + 0.2 * okBanner})` }}>
        <div style={{ padding: "14px 34px", borderRadius: 999, background: `${C.ok}1f`, border: `2px solid ${C.ok}`, color: C.ok, fontSize: 40, fontWeight: 700 }}>✓ صحيح: الأميتر على التوالي</div>
      </div>
      <AbsoluteFill style={{ background: C.bad, opacity: flash * 0.28, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/* =========================================================
   S6 — Ask the trainer (225 f)
   ========================================================= */
export const S6Ask: React.FC<{ dur: number; typeStart: number; typeEnd: number }> = ({ dur, typeStart, typeEnd }) => {
  const f = useCurrentFrame();
  const q = FACTS.ask_demo.question_ar as string;
  const typed = Math.floor(tw(f, typeStart, typeEnd, 0, 1, (x) => x) * q.length);
  const sent = f >= typeEnd + 6;
  const thinking = f >= typeEnd + 12 && f < typeEnd + 32;
  const ans = typeEnd + 32;
  const offline = 0.55 + 0.45 * Math.max(0, Math.sin(Math.max(0, f - 160) / 4) * tw(f, 160, 200, 1, 0));
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", opacity: sceneFade(f, dur) }}>
      <Title f={f} kicker="مساعد ذكي داخل الموقع" title={<>اسأل <span style={{ color: C.brand }}>المدرّب</span></>} />
      <div style={{ position: "absolute", top: 205, left: 96, padding: "10px 24px", borderRadius: 999, border: `2px solid ${C.ok}`, color: C.ok, fontSize: 30, fontWeight: 700, opacity: tw(f, 10, 20) * offline }}>يعمل دون إنترنت</div>
      <div style={{ position: "absolute", top: 400, bottom: 360, right: 96, left: 96, ...card, padding: 36, display: "flex", flexDirection: "column", gap: 26, ...rise(f, 4, 50) }}>
        {sent && (
          <div style={{ alignSelf: "flex-start", maxWidth: "88%", padding: "22px 30px", borderRadius: "30px 30px 30px 8px", background: `${C.brand}26`, border: `2px solid ${C.brand}66`, color: C.text, fontSize: 40, ...pop(f, typeEnd + 6, 10) }}>{q}</div>
        )}
        {thinking && (
          <div style={{ alignSelf: "flex-end", display: "flex", gap: 12, padding: "24px 30px", borderRadius: 30, background: C.surface_3 }}>
            {[0, 1, 2].map((i) => <span key={i} style={{ width: 16, height: 16, borderRadius: 8, background: C.muted, opacity: 0.35 + 0.65 * Math.abs(Math.sin((f + i * 4) / 5)) }} />)}
          </div>
        )}
        {f >= ans && (
          <div style={{ alignSelf: "flex-end", width: "92%", padding: "30px 34px", borderRadius: "30px 30px 8px 30px", background: C.surface_3, border: `1.5px solid ${C.line_strong}`, ...rise(f, ans, 30, 12) }}>
            <div style={{ fontSize: 36, color: C.text_2, ...rise(f, ans + 2, 16) }}>حسب قانون أوم:</div>
            <Eq size={52} style={{ marginTop: 14, ...rise(f, ans + 10, 16) }}><span style={{ color: I }}>I</span> = <span style={{ color: V }}>V</span> ÷ <span style={{ color: R }}>R</span></Eq>
            <Eq size={52} style={{ marginTop: 10, ...rise(f, ans + 20, 16) }}><span style={{ color: I }}>I</span> = <span style={{ color: V }}>12 V</span> ÷ <span style={{ color: R }}>4 Ω</span></Eq>
            <Eq size={92} style={{ marginTop: 20, color: I, textShadow: `0 0 30px ${I}66`, ...pop(f, ans + 34, 16), transformOrigin: "0% 50%" }}>{FACTS.ask_demo.answer}</Eq>
          </div>
        )}
        <div style={{ marginTop: "auto", display: "flex", gap: 18 }}>
          <div style={{ flex: 1, padding: "24px 28px", borderRadius: 22, border: `2px solid ${typed > 0 && !sent ? C.brand : C.line_strong}`, background: C.bg_2, fontSize: 36, color: typed && !sent ? C.text : C.muted, whiteSpace: "nowrap", overflow: "hidden" }}>
            {sent || typed === 0 ? "اكتب سؤالك هنا…" : q.slice(0, typed)}
            {!sent && typed > 0 && <span style={{ opacity: Math.floor(f / 8) % 2 ? 1 : 0, color: C.brand }}>|</span>}
          </div>
          <div style={{ padding: "24px 38px", borderRadius: 22, background: C.brand, color: C.brand_ink, fontSize: 38, fontWeight: 700, transform: `scale(${f >= typeEnd + 2 && f < typeEnd + 8 ? 0.92 : 1})` }}>اسأل</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =========================================================
   S7 — Features (150 f): a current pulse lights each tile
   ========================================================= */
const ico = (k: string, col: string) => {
  const p = { fill: "none", stroke: col, strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (k) {
    case "calc": return <g {...p}><rect x={14} y={8} width={52} height={64} rx={8} /><rect x={22} y={16} width={36} height={14} rx={3} /><path d="M24 42h4M38 42h4M52 42h4M24 54h4M38 54h4M52 54h4M24 64h4M38 64h4M52 64h4" /></g>;
    case "quiz": return <g {...p}><circle cx={40} cy={40} r={30} /><path d="M26 41l10 10 19-21" /></g>;
    case "book": return <g {...p}><path d="M12 16h22a8 8 0 0 1 8 8v44a6 6 0 0 0-6-6H12zM68 16H48a8 8 0 0 0-8 8v44a6 6 0 0 1 6-6h22z" /></g>;
    case "moon": return <g {...p}><path d="M60 48A26 26 0 1 1 34 16a20 20 0 0 0 26 32z" /></g>;
    case "offline": return <g {...p}><path d="M10 30a44 44 0 0 1 60 0M20 42a30 30 0 0 1 40 0M30 54a16 16 0 0 1 20 0" /><circle cx={40} cy={64} r={3} fill={col} /><path d="M12 12l56 56" /></g>;
    default: return <g {...p}><path d="M40 8l7 20 20 7-20 7-7 20-7-20-20-7 20-7zM64 54l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /></g>;
  }
};
export const S7Features: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const tiles = [
    { k: "calc", t: `${FACTS.calculators} حاسبات هندسية`, c: C.brand },
    { k: "quiz", t: `${FACTS.quiz_questions} سؤالاً تفاعلياً`, c: C.ok },
    { k: "book", t: `قاموس ${FACTS.glossary_terms} مصطلحاً`, c: R },
    { k: "moon", t: "وضع ليلي ونهاري", c: V },
    { k: "offline", t: "يعمل دون إنترنت", c: I },
    { k: "ai", t: "توثيق الذكاء الاصطناعي", c: Q.P_power },
  ];
  const pos = [[770, 620], [310, 620], [310, 980], [770, 980], [770, 1340], [310, 1340]];
  const SNAKE = "M" + pos.map((p) => p.join(" ")).join(" L");
  const prog = tw(f, 8, 100, 0, 1, (x) => x);
  const litAt = (i: number) => 8 + (i / 5) * 92;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", opacity: sceneFade(f, dur) }}>
      <Title f={f} kicker="وفي الموقع أيضاً" title="أدوات للمتدرب" />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <path d={SNAKE} fill="none" stroke={C.wire} strokeWidth={6} strokeLinejoin="round" opacity={0.6} {...drawPath(SNAKE, Math.min(1, prog * 1.05))} />
      </svg>
      {tiles.map((t, i) => {
        const lit = tw(f, litAt(i), litAt(i) + 8);
        return (
          <div key={i} style={{ position: "absolute", left: pos[i][0] - 210, top: pos[i][1] - 150, width: 420, height: 300, ...card, borderColor: lit > 0.5 ? t.c : C.line, boxShadow: lit > 0.5 ? `0 0 40px -10px ${t.c}` : card.boxShadow, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22, ...pop(f, 4 + i * 3.3, 14) }}>
            <svg width={96} height={96} viewBox="0 0 80 80" style={{ opacity: 0.45 + 0.55 * lit }}>{ico(t.k, lit > 0.5 ? t.c : C.muted)}</svg>
            <div style={{ fontSize: 36, fontWeight: 700, color: lit > 0.5 ? C.text : C.text_2, textAlign: "center", padding: "0 20px" }}>{t.t}</div>
          </div>
        );
      })}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {prog > 0 && prog < 1 && <Charges d={SNAKE} t={prog * getLength(SNAKE)} count={1} r={14} />}
      </svg>
    </AbsoluteFill>
  );
};

/* =========================================================
   S8 — Outro (150 f): logo, name, ID, college, link + QR
   ========================================================= */
const qr = QRCode.create(F.url, { errorCorrectionLevel: "M" });
export const S8Outro: React.FC = () => {
  const f = useCurrentFrame();
  const n = qr.modules.size;
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(x, y)) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={C.bg} />);
  const DIV = "M240 1000 H840";
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", alignItems: "center", opacity: tw(f, 0, 8) }}>
      <div style={{ position: "absolute", top: 240 }}><Logo size={220} f={f} at={0} glow={tw(f, 30, 60)} /></div>
      <div style={{ position: "absolute", top: 560, width: "100%", textAlign: "center" }}>
        <div style={{ fontSize: 88, fontWeight: 700, color: C.text, ...rise(f, 18) }}>{F.student_name_ar}</div>
        <div style={{ fontSize: 44, color: C.text_2, marginTop: 16, ...rise(f, 26) }}>الرقم التدريبي <L style={{ color: C.brand_2, fontWeight: 700 }}>{F.student_id}</L></div>
        <div style={{ fontSize: 44, color: C.text_2, marginTop: 8, ...rise(f, 32) }}>{F.college_ar}</div>
      </div>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <path d={DIV} stroke={C.brand} strokeWidth={5} strokeLinecap="round" opacity={0.7} {...drawPath(DIV, tw(f, 38, 62, 0, 1, EASE_IO))} />
        {f > 62 && <Charges d={DIV} t={(f - 62) * 6} count={6} r={6} opacity={tw(f, 62, 70) * tw(f, 110, 120, 1, 0)} />}
      </svg>
      <div style={{ position: "absolute", top: 1060, padding: 26, borderRadius: 32, background: "#ffffff", ...pop(f, 52, 16) }}>
        <svg width={330} height={330} viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges">{cells}</svg>
      </div>
      <div dir="ltr" style={{ position: "absolute", top: 1480, padding: "16px 36px", borderRadius: 999, border: `2px solid ${C.brand}`, color: C.brand_2, fontFamily: MONO, fontSize: 40, fontWeight: 700, ...rise(f, 66) }}>{F.url_display}</div>
      <div style={{ position: "absolute", top: 1600, fontSize: 30, color: C.muted, ...rise(f, 74) }}><L>{F.course_code}</L> · مسابقة التقنية الإلكترونية التخصصية</div>
    </AbsoluteFill>
  );
};
