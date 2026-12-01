import React from "react";
import { AbsoluteFill, Easing, interpolate, staticFile, delayRender, continueRender, useCurrentFrame } from "remotion";
import { getLength, getPointAtLength, evolvePath } from "@remotion/paths";
import brand from "../../مرجع-1-الهوية.json";

/* ---------- tokens (all from reference 1) ---------- */
export const B = brand as any;
export const C = B.color;
export const Q = B.color.quantity;
export const F = B.project;
export const FACTS = B.verified_facts;
export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const FONT = `'${B.typography.family}', system-ui, sans-serif`;
export const MONO = B.typography.mono_for_equations;

/* ---------- fonts: block rendering until the brand font is loaded ---------- */
const AR = "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+200C-200E, U+FB50-FDFF, U+FE70-FEFC";
const LAT = "U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2212, U+2215";
const fontHandle = delayRender("brand font");
Promise.all(
  [400, 500, 700].flatMap((w) => [
    new FontFace(B.typography.family, `url(${staticFile(`fonts/plex-arabic-arabic-${w}.woff2`)})`, { weight: String(w), unicodeRange: AR }),
    new FontFace(B.typography.family, `url(${staticFile(`fonts/plex-arabic-latin-${w}.woff2`)})`, { weight: String(w), unicodeRange: LAT }),
  ]).map((f) => f.load().then((ff) => (document.fonts as any).add(ff)))
).then(() => continueRender(fontHandle));

/* ---------- easing helpers ---------- */
const [e1, e2, e3, e4] = B.motion.ease_out.match(/[\d.]+/g).map(Number);
export const EASE = Easing.bezier(e1, e2, e3, e4);
export const EASE_IO = Easing.bezier(0.65, 0, 0.35, 1);
export const BACK = Easing.bezier(0.34, 1.4, 0.64, 1); // gentle outBack (<10% overshoot)
export const tw = (f: number, a: number, b: number, from = 0, to = 1, ease = EASE) =>
  interpolate(f, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/** fade + rise for any element, starting at frame `at` */
export const rise = (f: number, at: number, dist = 40, dur = 14): React.CSSProperties => ({
  opacity: tw(f, at, at + dur),
  transform: `translateY(${tw(f, at, at + dur, dist, 0)}px)`,
});
export const pop = (f: number, at: number, dur = 14): React.CSSProperties => ({
  opacity: tw(f, at, at + dur * 0.6),
  transform: `scale(${tw(f, at, at + dur, 0.6, 1, BACK)})`,
});

/* ---------- LTR isolate for numbers/equations ---------- */
export const L: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <bdi dir="ltr" style={{ unicodeBidi: "isolate", direction: "ltr", ...style }}>{children}</bdi>
);

/* ---------- background: blueprint grid + two brand glows ---------- */
export const Background: React.FC = () => {
  const f = useCurrentFrame();
  const g = B.background.grid;
  const drift = (f * 0.2) % g.cell_px;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${g.color} 1px, transparent 1px), linear-gradient(90deg, ${g.color} 1px, transparent 1px)`,
          backgroundSize: `${g.cell_px * 2}px ${g.cell_px * 2}px`,
          backgroundPosition: `${drift}px ${drift}px`,
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(1200px 520px at 90% 0%, ${C.brand}24, transparent 70%), radial-gradient(1000px 480px at 0% 100%, ${Q.I_current}1c, transparent 70%)` }} />
    </AbsoluteFill>
  );
};

/* ---------- moving charges along an SVG path ---------- */
export const Charges: React.FC<{ d: string; t: number; count: number; color?: string; r?: number; opacity?: number }> = ({ d, t, count, color = Q.I_current, r = 7, opacity = 1 }) => {
  const len = getLength(d);
  const dots = [];
  for (let i = 0; i < count; i++) {
    let s = ((i / count) * len + t) % len;
    if (s < 0) s += len;
    const p = getPointAtLength(d, s);
    dots.push(<circle key={i} cx={p.x} cy={p.y} r={r} fill={color} opacity={opacity} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />);
  }
  return <g>{dots}</g>;
};

export const drawPath = (d: string, progress: number) => {
  const { strokeDasharray, strokeDashoffset } = evolvePath(Math.max(0.0001, progress), d);
  // hide the round-cap dot that would otherwise show before drawing starts
  return { strokeDasharray, strokeDashoffset, strokeOpacity: progress > 0.002 ? 1 : 0 };
};

/* ---------- logo (built in reference-1 build order) ---------- */
export const Logo: React.FC<{ size: number; f: number; at?: number; glow?: number }> = ({ size, f, at = 0, glow = 0 }) => {
  const lead = tw(f, at, at + 14);
  const body = tw(f, at + 10, at + 26);
  const term = tw(f, at + 22, at + 32, 0, 1, BACK);
  const box = tw(f, at, at + 10);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{ overflow: "visible", filter: glow ? `drop-shadow(0 0 ${24 * glow}px ${C.brand}88)` : undefined }}>
      <rect width="64" height="64" rx="14" fill={C.bg_2} stroke={C.line_strong} strokeWidth={0.6} opacity={box} />
      <path d="M10 32h11" stroke={C.brand} strokeWidth="4" strokeLinecap="round" fill="none" {...drawPath("M21 32H10", lead)} />
      <path d="M43 32h11" stroke={C.brand} strokeWidth="4" strokeLinecap="round" fill="none" {...drawPath("M43 32h11", lead)} />
      <rect x="21" y="25" width="22" height="14" rx="2" fill="none" stroke={Q.R_resistance} strokeWidth="3.5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - body} opacity={body > 0.01 ? 1 : 0} />
      <circle cx="10" cy="32" r={4 * term} fill={Q.I_current} />
      <circle cx="54" cy="32" r={4 * term} fill={Q.I_current} />
    </svg>
  );
};

/* ---------- phone frame (no commercial device art) ---------- */
export const Phone: React.FC<{ width: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ width, children, style }) => {
  const h = width * (1688 / 780);
  return (
    <div style={{ position: "relative", width: width + 28, height: h + 28, borderRadius: 64, background: "#05080f", border: `3px solid ${C.line_strong}`, padding: 14, boxShadow: `0 40px 90px -30px #000, 0 0 0 1px ${C.line}`, ...style }}>
      <div style={{ width, height: h, borderRadius: 50, overflow: "hidden", position: "relative", background: C.bg }}>{children}</div>
      <div style={{ position: "absolute", top: 26, left: "50%", width: 120, height: 30, marginLeft: -60, borderRadius: 20, background: "#05080f" }} />
    </div>
  );
};

/* ---------- card surface ---------- */
export const card: React.CSSProperties = {
  background: `${C.surface}ee`,
  border: `1.5px solid ${C.line}`,
  borderRadius: B.shape.radius * 2,
  boxShadow: "0 24px 60px -24px rgba(0,0,0,0.7)",
};

/** scene-level fade in/out so cuts land cleanly on the beat */
export const sceneFade = (f: number, dur: number, inF = 8, outF = 8) =>
  Math.min(tw(f, 0, inF), 1 - tw(f, dur - outF, dur));
