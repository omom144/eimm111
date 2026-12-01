import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, Q, F, FACTS, FONT, MONO, tw, rise, pop, L, Charges, drawPath, Logo, BACK, EASE_IO, card, sceneFade } from "./lib";

/* =========================================================
   S1 — Hook (150 f): wire draws, parts pop, switch closes,
   current flows, lamp lights. Then it collapses into the logo.
   ========================================================= */
const LOOP = "M170 1010 V760 H910 V1260 H170 Z";
export const S1Hook: React.FC = () => {
  const f = useCurrentFrame();
  const draw = tw(f, 0, 45, 0, 1, EASE_IO);
  const comp = (i: number) => pop(f, 30 + i * 3.3, 14);
  const lever = tw(f, 66, 78, -32, 0, BACK);
  const flowing = f >= 76;
  const glow = tw(f, 80, 101);
  const amps = tw(f, 85, 112) * 0.5;
  // exit: shrink toward the logo spot
  const out = tw(f, 128, 150, 0, 1, EASE_IO);
  const scale = 1 - out * 0.72;
  const ty = -out * 380;
  const words = ["التيار…", "تشوفه", "يمشي"];
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", opacity: 1 - tw(f, 140, 150) }}>
      <div style={{ position: "absolute", top: 300, width: "100%", textAlign: "center", color: C.text, fontWeight: 700, fontSize: 104, lineHeight: 1.25, opacity: 1 - out }}>
        <span style={{ display: "inline-block", ...rise(f, 14) }}>{words[0]}</span>
        <br />
        <span style={{ display: "inline-block", ...rise(f, 24) }}>{words[1]}</span>{" "}
        <span style={{ display: "inline-block", color: Q.I_current, textShadow: `0 0 ${30 * glow}px ${Q.I_current}`, ...rise(f, 32) }}>{words[2]}</span>
      </div>
      <svg width={1080} height={1920} style={{ position: "absolute", transform: `translateY(${ty}px) scale(${scale})`, transformOrigin: "540px 1010px" }}>
        <path d={LOOP} fill="none" stroke={C.wire} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" {...drawPath(LOOP, draw)} />
        {flowing && <Charges d={LOOP} t={(f - 76) * 9.2} count={22} opacity={tw(f, 76, 86)} r={9} />}
        {/* source: long (+) and short plate */}
        <g style={{ ...comp(0), transformOrigin: "170px 1010px", transformBox: "view-box" } as any}>
          <rect x={120} y={985} width={100} height={50} fill={C.bg} />
          <line x1={125} y1={994} x2={215} y2={994} stroke={C.component} strokeWidth={8} strokeLinecap="round" />
          <line x1={145} y1={1026} x2={195} y2={1026} stroke={C.component} strokeWidth={8} strokeLinecap="round" />
          <text x={245} y={1022} fill={Q.V_voltage} fontSize={46} fontWeight={700} textAnchor="start" fontFamily={FONT} direction="ltr">{FACTS.hero_circuit.E}</text>
        </g>
        {/* switch */}
        <g style={{ ...comp(1), transformOrigin: "380px 760px", transformBox: "view-box" } as any}>
          <rect x={340} y={740} width={80} height={40} fill={C.bg} />
          <circle cx={345} cy={760} r={9} fill={C.component} />
          <circle cx={415} cy={760} r={9} fill={C.component} />
          <line x1={345} y1={760} x2={418} y2={760} stroke={C.component} strokeWidth={8} strokeLinecap="round" transform={`rotate(${lever} 345 760)`} />
        </g>
        {/* resistor */}
        <g style={{ ...comp(2), transformOrigin: "660px 760px", transformBox: "view-box" } as any}>
          <rect x={580} y={732} width={160} height={56} rx={6} fill={C.bg} stroke={Q.R_resistance} strokeWidth={8} />
          <text x={660} y={700} fill={Q.R_resistance} fontSize={46} fontWeight={700} textAnchor="middle" fontFamily={FONT} direction="ltr">{FACTS.hero_circuit.R}</text>
        </g>
        {/* lamp */}
        <g style={{ ...comp(3), transformOrigin: "910px 1010px", transformBox: "view-box" } as any}>
          <circle cx={910} cy={1010} r={110} fill={Q.V_voltage} opacity={0.32 * glow} style={{ filter: "blur(26px)" }} />
          <circle cx={910} cy={1010} r={48} fill={glow > 0.05 ? `rgba(251,191,36,${0.25 + 0.55 * glow})` : C.bg} stroke={C.component} strokeWidth={8} />
          <path d="M876 976 L944 1044 M944 976 L876 1044" stroke={C.component} strokeWidth={7} strokeLinecap="round" />
        </g>
        {/* ammeter */}
        <g style={{ ...comp(4), transformOrigin: "540px 1260px", transformBox: "view-box" } as any}>
          <circle cx={540} cy={1260} r={52} fill={C.bg} stroke={Q.I_current} strokeWidth={8} />
          <text x={540} y={1279} fill={Q.I_current} fontSize={54} fontWeight={700} textAnchor="middle" fontFamily={FONT}>A</text>
        </g>
        <g opacity={tw(f, 84, 94)}>
          <rect x={370} y={1350} width={340} height={96} rx={16} fill={C.lcd_bg} stroke={C.line_strong} strokeWidth={3} />
          <text x={540} y={1415} fill={C.lcd_text} fontSize={54} fontWeight={700} textAnchor="middle" fontFamily={MONO} direction="ltr">{`I = ${amps.toFixed(2)} A`}</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/* =========================================================
   S2 — Logo + title (255 f)
   ========================================================= */
export const S2Logo: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const under = tw(f, 92, 122, 0, 1, EASE_IO);
  const UNDER = "M150 1235 H930";
  const title = F.title_ar.split(" ");
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", alignItems: "center", opacity: sceneFade(f, dur, 1, 10) }}>
      <div style={{ position: "absolute", top: 440 }}>
        <Logo size={300} f={f} at={0} glow={tw(f, 30, 50) * (0.6 + 0.4 * Math.sin(f / 9))} />
      </div>
      <div style={{ position: "absolute", top: 830, width: "100%", textAlign: "center" }}>
        <div style={{ fontSize: 104, fontWeight: 700, color: C.text }}>
          {title.map((w: string, i: number) => (
            <span key={i} style={{ display: "inline-block", margin: "0 14px", ...rise(f, 40 + i * 6) }}>{w}</span>
          ))}
        </div>
        <div style={{ marginTop: 18, fontSize: 52, color: C.muted, fontWeight: 500, letterSpacing: 6, ...rise(f, 62) }}>
          <L>{F.course_code}</L>
        </div>
        <div style={{ marginTop: 34, fontSize: 78, fontWeight: 700, color: C.brand, ...rise(f, 80) }}>{F.subtitle_ar}</div>
      </div>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <path d={UNDER} stroke={C.brand} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.7} {...drawPath(UNDER, under)} />
        {f > 122 && <Charges d={UNDER} t={(f - 122) * 6} count={9} r={7} opacity={tw(f, 122, 132)} />}
      </svg>
      <div style={{ position: "absolute", top: 1370, display: "flex", gap: 20, flexDirection: "column", alignItems: "center" }}>
        <div style={{ ...card, padding: "22px 40px", fontSize: 40, color: C.text_2, display: "flex", gap: 18, alignItems: "center", ...rise(f, 130) }}>
          <span style={{ color: C.ok, fontWeight: 700 }}>✓</span> مبني من الخطة التدريبية المعتمدة
        </div>
        <div style={{ fontSize: 34, color: C.muted, ...rise(f, 142) }}>{F.specialization_ar}</div>
      </div>
    </AbsoluteFill>
  );
};

/* =========================================================
   S3 — Coverage map (285 f)
   phase 1: plan description, phrases light up in order
   phase 2: description lifts, 7 unit + 8 lab cards, 100% ring
   ========================================================= */
type Seg = { t: string; k?: "u" | "l"; n?: number };
const DESC: Seg[] = [
  { t: "من خلال هذا المقرر يتم التدريب على مبادئ وأسس ونظريات دوائر التيار المستمر وتحليلها، حيث يتم التعرف على " },
  { t: "المفاهيم الأساسية في الكهرباء والكميات الكهربائية", k: "u", n: 1 },
  { t: "، ثم التدريب على القوانين الأساسية مثل " },
  { t: "قوانين أوم", k: "u", n: 2 }, { t: " " },
  { t: "وكيرشوف", k: "u", n: 3 }, { t: " " },
  { t: "وقوانين القدرة", k: "u", n: 4 }, { t: " " },
  { t: "ومقسم الجهد والتيار", k: "u", n: 5 }, { t: " " },
  { t: "وتحقيقها عملياً من خلال توصيل المقاومات بطرق مختلفة وعمل القياسات اللازمة", k: "l" },
  { t: "، بعد ذلك يتعلم المتدرب " },
  { t: "نظريات", k: "u", n: 7 }, { t: " " },
  { t: "وطرق تحليل الدوائر الكهربائية", k: "u", n: 6 }, { t: " " },
  { t: "ويتأكد من تحقيقها عملياً", k: "l" }, { t: "." },
];
const UNITS = ["المفاهيم والكميات", "قانون أوم", "كيرشوف والتوصيل", "القدرة والطاقة", "مقسّم الجهد والتيار", "طرق التحليل", "نظريات الدوائر"];
const LABS = ["الملتيميتر وكود الألوان", "قانون أوم", "توصيل المقاومات", "قانونا كيرشوف", "القدرة الكهربائية", "المقسّمات", "التراكب والتحليل", "ثفنن وأقصى قدرة"];

export const S3Coverage: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  let hi = 0;
  const lift = tw(f, 120, 145, 0, 1, EASE_IO);
  const ring = tw(f, 205, 250, 0, 1, EASE_IO);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: "rtl", opacity: sceneFade(f, dur) }}>
      <div style={{ position: "absolute", top: 170, right: 96, left: 96, ...rise(f, 2) }}>
        <div style={{ fontSize: 34, color: C.brand_2, fontWeight: 500 }}>وصف المقرر — الخطة التدريبية</div>
        <div style={{ fontSize: 76, fontWeight: 700, color: C.text, marginTop: 6 }}>خريطة التغطية</div>
      </div>
      <div
        style={{
          position: "absolute", top: 400, right: 96, left: 96, padding: "40px 44px", ...card,
          fontSize: 39, lineHeight: 1.85, color: C.muted,
          transform: `translateY(${-lift * 70}px) scale(${1 - lift * 0.42})`, transformOrigin: "50% 0%", opacity: 1 - lift * 0.35,
        }}
      >
        {DESC.map((s, i) => {
          if (!s.k) return <span key={i}>{s.t}</span>;
          const at = 14 + hi++ * 11;
          const on = tw(f, at, at + 8);
          const col = s.k === "u" ? C.brand : Q.I_current;
          return (
            <span key={i} style={{ color: on > 0.5 ? (s.k === "u" ? C.brand_2 : Q.I_current) : C.text_2, background: `${col}${Math.round(on * 0x30).toString(16).padStart(2, "0")}`, borderRadius: 8, padding: "2px 4px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" as any, fontWeight: on > 0.5 ? 700 : 400 }}>
              {s.t}
              {s.n && (
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 46, height: 46, borderRadius: 23, background: C.brand, color: C.brand_ink, fontSize: 28, fontWeight: 700, marginInlineStart: 8, verticalAlign: "middle", ...pop(f, at + 2, 10) }}>{s.n}</span>
              )}
            </span>
          );
        })}
      </div>
      {/* phase 2: cards */}
      <div style={{ position: "absolute", top: 880, right: 96, left: 96, display: "flex", gap: 26 }}>
        {[{ head: `${FACTS.units} وحدات نظرية`, items: UNITS, col: C.brand, at: 140 }, { head: `${FACTS.labs} تجارب عملية`, items: LABS, col: Q.I_current, at: 160 }].map((g, gi) => (
          <div key={gi} style={{ flex: 1 }}>
            <div style={{ fontSize: 36, fontWeight: 700, color: g.col, marginBottom: 14, ...rise(f, g.at - 6) }}>{g.head}</div>
            {g.items.map((t, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", marginBottom: 10, ...card, borderRadius: 18, borderColor: `${g.col}55`, fontSize: 29, color: C.text, ...rise(f, g.at + i * 3.3, 26, 10) }}>
                <span style={{ minWidth: 40, height: 40, borderRadius: 10, background: `${g.col}26`, color: g.col, fontWeight: 700, fontSize: 25, display: "flex", alignItems: "center", justifyContent: "center" }}><L>{i + 1}</L></span>
                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {/* 100% ring */}
      <div style={{ position: "absolute", top: 1585, right: 96, left: 96, display: "flex", alignItems: "center", gap: 36, ...rise(f, 196) }}>
        <svg width={170} height={170} viewBox="0 0 170 170">
          <circle cx={85} cy={85} r={70} fill="none" stroke={C.line} strokeWidth={14} />
          <circle cx={85} cy={85} r={70} fill="none" stroke={C.ok} strokeWidth={14} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform="rotate(-90 85 85)" style={{ filter: `drop-shadow(0 0 10px ${C.ok}88)` }} />
          <text x={85} y={98} textAnchor="middle" fill={C.text} fontSize={40} fontWeight={700} fontFamily={FONT} direction="ltr">{`${Math.round(ring * FACTS.plan_coverage_percent)}%`}</text>
        </svg>
        <div>
          <div style={{ fontSize: 58, fontWeight: 700, color: C.ok }}>تغطية كاملة</div>
          <div style={{ fontSize: 34, color: C.text_2, marginTop: 4 }}>
            <L>{FACTS.units}</L> وحدات · <L>{FACTS.labs}</L> تجارب · <L>{FACTS.quiz_questions}</L> سؤالاً
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
