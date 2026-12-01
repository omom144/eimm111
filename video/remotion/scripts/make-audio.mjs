// Generates the soundtrack and SFX procedurally (no third-party audio, no licensing).
// 120 BPM -> one beat = 0.5 s = 15 frames at 30 fps. Scene cuts and the climax sit on beats.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const SR = 44100;
const OUT = join(import.meta.dirname, "../public/audio");
const FPS = 30;
const CUTS = [150, 405, 690, 945, 1275, 1500, 1650]; // scene-change frames (multiples of 15)
const CLIMAX = 1095; // lab warning frame (beat 73)

function wav(name, L, R = L) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    buf.writeInt16LE((l * 32767) | 0, 44 + i * 4); buf.writeInt16LE((r * 32767) | 0, 46 + i * 4);
  }
  writeFileSync(join(OUT, name), buf);
}
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/* ---------- music ---------- */
const DUR = 60, N = DUR * SR;
const L = new Float32Array(N), R = new Float32Array(N);
// A minor - F - C - G, two bars (4 s) each
const chords = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]];
const roots = [45, 41, 48, 43];
for (let i = 0; i < N; i++) {
  const t = i / SR, ci = Math.floor(t / 4) % 4, ct = t % 4;
  const env = Math.min(1, ct / 0.8) * Math.min(1, (4 - ct) / 0.6 + 0.35);
  let pl = 0, pr = 0;
  for (const m of chords[ci]) {
    const f = hz(m);
    pl += Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 1.003 * t + 1);
    pr += Math.sin(2 * Math.PI * f * 0.997 * t + 0.5) + 0.35 * Math.sin(2 * Math.PI * f * 2 * t);
  }
  const pad = 0.045 * env;
  L[i] += pl * pad; R[i] += pr * pad;
  // bass pulse on every beat (8th-note feel on the off-beat, quieter)
  const bt = t % 0.5, bf = hz(roots[ci]);
  const bass = Math.sin(2 * Math.PI * bf * t) * Math.exp(-bt * 7) * 0.16 + Math.sin(2 * Math.PI * bf * 2 * t) * Math.exp(-((t + 0.25) % 0.5) * 12) * 0.04;
  // soft kick on beats 1 and 3 of each bar
  const kt = t % 1, kick = Math.sin(2 * Math.PI * (50 + 70 * Math.exp(-kt * 30)) * kt) * Math.exp(-kt * 9) * 0.22;
  // closed hat on off-beats
  const ht = (t + 0.25) % 0.5, hat = rnd() * Math.exp(-ht * 60) * 0.025;
  L[i] += bass + kick + hat; R[i] += bass + kick + hat * 0.8;
}
// scene-change hits: low boom + short noise swell
for (const f of CUTS) {
  const s0 = Math.floor((f / FPS) * SR);
  for (let k = 0; k < SR * 0.9 && s0 + k < N; k++) {
    const t = k / SR, v = Math.sin(2 * Math.PI * (42 + 60 * Math.exp(-t * 18)) * t) * Math.exp(-t * 4.5) * 0.32 + rnd() * Math.exp(-t * 14) * 0.06;
    L[s0 + k] += v; R[s0 + k] += v;
  }
}
// riser into the climax, then a beat of near-silence
const c0 = (CLIMAX / FPS) * SR;
for (let i = Math.floor(c0 - 2 * SR); i < c0; i++) {
  const p = (i - (c0 - 2 * SR)) / (2 * SR), t = i / SR;
  const v = (rnd() * 0.05 + Math.sin(2 * Math.PI * (300 + 1500 * p * p) * t) * 0.03) * p * p;
  L[i] += v; R[i] += v;
}
for (let i = Math.floor(c0); i < c0 + 1.0 * SR; i++) { const g = 0.15 + 0.85 * Math.pow((i - c0) / SR, 2); L[i] *= g; R[i] *= g; }
// master fade in/out
for (let i = 0; i < N; i++) { const t = i / SR, g = Math.min(1, t / 1) * Math.min(1, (DUR - t) / 2.5); L[i] *= g * 0.9; R[i] *= g * 0.9; }
wav("music.wav", L, R);

/* ---------- sfx ---------- */
const make = (secs, fn) => { const a = new Float32Array(Math.floor(secs * SR)); for (let i = 0; i < a.length; i++) a[i] = fn(i / SR); return a; };
wav("click.wav", make(0.05, (t) => (rnd() * 0.6 + Math.sin(2 * Math.PI * 2200 * t) * 0.4) * Math.exp(-t * 180)));
wav("hum.wav", make(0.9, (t) => (Math.sin(2 * Math.PI * 120 * t) + 0.4 * Math.sin(2 * Math.PI * 240 * t)) * 0.35 * Math.min(1, t / 0.08) * Math.exp(-t * 3)));
wav("beep.wav", make(0.42, (t) => { const on = t < 0.15 || (t > 0.22 && t < 0.37); return on ? Math.sign(Math.sin(2 * Math.PI * 880 * t)) * 0.18 : 0; }));
wav("type.wav", make(0.03, (t) => rnd() * 0.5 * Math.exp(-t * 260)));
wav("pop.wav", make(0.12, (t) => Math.sin(2 * Math.PI * (500 + 900 * Math.exp(-t * 40)) * t) * 0.35 * Math.exp(-t * 30)));
// motion / UI sounds for the no-voice cut
let lp = 0;
wav("whoosh.wav", make(0.7, (t) => { const env = Math.sin(Math.PI * Math.min(1, t / 0.7)) ** 2; const a = 0.04 + 0.5 * (t / 0.7); lp += a * (rnd() - lp); return lp * env * 0.9; }));
wav("tick.wav", make(0.025, (t) => (Math.sin(2 * Math.PI * 3800 * t) * 0.5 + rnd() * 0.3) * Math.exp(-t * 320)));
wav("ding.wav", make(0.9, (t) => (Math.sin(2 * Math.PI * 1320 * t) * 0.5 + Math.sin(2 * Math.PI * 1980 * t) * 0.3 + Math.sin(2 * Math.PI * 2640 * t) * 0.12) * 0.32 * Math.min(1, t / 0.004) * Math.exp(-t * 6)));
wav("press.wav", make(0.09, (t) => (Math.sin(2 * Math.PI * (180 + 260 * Math.exp(-t * 60)) * t) * 0.6 + rnd() * 0.2 * Math.exp(-t * 200)) * Math.exp(-t * 45)));
let lp2 = 0;
wav("swell.wav", make(1.4, (t) => { const p = t / 1.4; const env = p < 0.85 ? p * p : (1 - p) / 0.15 * 0.72; const a = 0.02 + 0.3 * p; lp2 += a * (rnd() - lp2); return (lp2 * 0.8 + Math.sin(2 * Math.PI * (220 + 440 * p) * t) * 0.08) * env; }));
console.log("audio written to", OUT);
