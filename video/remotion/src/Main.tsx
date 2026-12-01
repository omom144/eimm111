import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, interpolate } from "remotion";
import { Background } from "./lib";
import vo from "./vo.json";
import { S1Hook, S2Logo, S3Coverage } from "./scenes1";
import { S4Examples, S5Lab, S6Ask, S7Features, S8Outro } from "./scenes2";

/* Timeline — 120 BPM beat grid: every scene boundary is a multiple of 15 frames. */
export const SCENES = [
  { id: "S1", from: 0, dur: 150, vo: 20 },
  { id: "S2", from: 150, dur: 255, vo: 6 },
  { id: "S3", from: 405, dur: 285, vo: 6 },
  { id: "S4", from: 690, dur: 255, vo: 6 },
  { id: "S5", from: 945, dur: 330, vo: 6 },
  { id: "S6", from: 1275, dur: 225, vo: 6 },
  { id: "S7", from: 1500, dur: 150, vo: 6 },
  { id: "S8", from: 1650, dur: 150, vo: 4 },
] as const;
export const TOTAL = 1800;
const CLIMAX_LOCAL = 150; // S5 frame 150 = global 1095 (beat 73)
const TYPE = { start: 8, end: 62 };
// voice-over clips + measured lengths (written by scripts/make-vo-*.{sh,mjs}/split-vo.mjs) — also drive music ducking
const VO_LEN = vo.clips.map((c) => c.frames);

type Cue = [name: string, frame: number, vol: number];
const range = (a: number, b: number, step: number) => { const r: number[] = []; for (let x = a; x <= b; x += step) r.push(Math.round(x)); return r; };

/** Sound cues, in global frames, each tied to a visible motion (see scenes1/2.tsx for the matching animation frames). */
function cues(full: boolean): Cue[] {
  const S = SCENES.map((s) => s.from);
  const c: Cue[] = [
    // S1 hook — circuit draws, parts pop, switch, lamp, meter counts
    ["whoosh", 0, 0.5],
    ...[0, 1, 2, 3, 4].map((i): Cue => ["pop", Math.round(30 + i * 3.3), 0.35]),
    ["click", 70, 0.8],
    ["hum", 80, 0.7],
    ...range(86, 110, 4).map((f): Cue => ["tick", f, 0.25]),
    ["whoosh", 126, 0.55], // collapse into logo
    // S2 logo + title
    ["tick", S[1] + 2, 0.4], ["tick", S[1] + 12, 0.4], ["pop", S[1] + 24, 0.5],
    ...[0, 1, 2].map((i): Cue => ["pop", S[1] + 40 + i * 6, 0.3]),
    ["pop", S[1] + 62, 0.3], ["pop", S[1] + 80, 0.4],
    ["whoosh", S[1] + 90, 0.35],
    ["press", S[1] + 130, 0.6],
    // S3 coverage — each plan phrase lights up, cards stack in, ring fills, done
    ...range(0, 8, 1).map((i): Cue => ["tick", S[2] + 14 + i * 11, 0.45]),
    ["whoosh", S[2] + 118, 0.45],
    ...range(0, 6, 1).map((i): Cue => ["pop", S[2] + Math.round(140 + i * 3.3), 0.22]),
    ...range(0, 7, 1).map((i): Cue => ["pop", S[2] + Math.round(160 + i * 3.3), 0.22]),
    ...range(205, 247, 4).map((f): Cue => ["tick", S[2] + f, 0.22]),
    ["ding", S[2] + 250, 0.55],
    // S4 examples — phone slides in, page scrolls, steps appear, check, counter
    ["whoosh", S[3] + 0, 0.5],
    ["swell", S[3] + 34, 0.25],
    ["pop", S[3] + 98, 0.45], ["pop", S[3] + 124, 0.45], ["pop", S[3] + 152, 0.45],
    ["ding", S[3] + 160, 0.55],
    ["pop", S[3] + 186, 0.4],
    ...range(190, 222, 3).map((f): Cue => ["tick", S[3] + f, 0.22]),
    // S5 lab — wires draw, slider moves, ammeter moved, short (beep), corrected
    ["whoosh", S[4] + 0, 0.4],
    ...range(40, 100, 5).map((f): Cue => ["tick", S[4] + f, 0.3]),
    ["whoosh", S[4] + 108, 0.5],
    ["swell", S[4] + CLIMAX_LOCAL - 42, 0.35],
    ["beep", S[4] + CLIMAX_LOCAL, 0.55],
    ["whoosh", S[4] + 238, 0.5],
    ["ding", S[4] + 268, 0.55],
    // S6 ask — typing, button press, send, answer lines, result
    ...range(TYPE.start, TYPE.end - 1, 3).map((f): Cue => ["type", S[5] + f, 0.5]),
    ["press", S[5] + TYPE.end + 2, 0.75],
    ["pop", S[5] + TYPE.end + 6, 0.55],
    ["tick", S[5] + TYPE.end + 34, 0.35], ["tick", S[5] + TYPE.end + 42, 0.35], ["tick", S[5] + TYPE.end + 52, 0.35],
    ["ding", S[5] + TYPE.end + 66, 0.6],
    // S7 features — tiles pop in, current pulse lights each one
    ...range(0, 5, 1).map((i): Cue => ["pop", S[6] + Math.round(4 + i * 3.3), 0.2]),
    ...range(0, 5, 1).map((i): Cue => ["tick", S[6] + Math.round(8 + (i / 5) * 92), 0.5]),
    // S8 outro — logo builds and glows, divider, QR, link
    ["tick", S[7] + 2, 0.35], ["tick", S[7] + 12, 0.35], ["pop", S[7] + 24, 0.45],
    ["hum", S[7] + 30, 0.5],
    ["whoosh", S[7] + 38, 0.3],
    ["pop", S[7] + 52, 0.5], ["pop", S[7] + 66, 0.4],
  ];
  // the voiced cut keeps only the essential cues so the narration stays clear
  return full ? c : c.filter(([n]) => ["click", "hum", "beep", "type", "pop"].includes(n));
}

export const Main: React.FC<{ voice?: boolean }> = ({ voice = true }) => {
  const s = (i: number) => SCENES[i];
  const voWin = SCENES.map((sc, i) => [sc.from + sc.vo, sc.from + sc.vo + VO_LEN[i]]);
  const musicVol = (f: number) => {
    const base = interpolate(f, [0, 30, TOTAL - 75, TOTAL], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    if (!voice) return base * 0.62;
    const inVo = voWin.some(([a, b]) => f >= a - 6 && f <= b + 6);
    return base * (inVo ? 0.32 : 0.6);
  };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Background />
      <Sequence from={s(0).from} durationInFrames={s(0).dur}><S1Hook /></Sequence>
      <Sequence from={s(1).from} durationInFrames={s(1).dur}><S2Logo dur={s(1).dur} /></Sequence>
      <Sequence from={s(2).from} durationInFrames={s(2).dur}><S3Coverage dur={s(2).dur} /></Sequence>
      <Sequence from={s(3).from} durationInFrames={s(3).dur}><S4Examples dur={s(3).dur} /></Sequence>
      <Sequence from={s(4).from} durationInFrames={s(4).dur}><S5Lab dur={s(4).dur} climax={CLIMAX_LOCAL} /></Sequence>
      <Sequence from={s(5).from} durationInFrames={s(5).dur}><S6Ask dur={s(5).dur} typeStart={TYPE.start} typeEnd={TYPE.end} /></Sequence>
      <Sequence from={s(6).from} durationInFrames={s(6).dur}><S7Features dur={s(6).dur} /></Sequence>
      <Sequence from={s(7).from} durationInFrames={s(7).dur}><S8Outro /></Sequence>

      {/* audio */}
      <Audio src={staticFile("audio/music.wav")} volume={musicVol} />
      {voice &&
        SCENES.map((sc, i) => (
          <Sequence key={sc.id} from={sc.from + sc.vo} durationInFrames={VO_LEN[i] + 10} layout="none">
            <Audio src={staticFile(vo.clips[i].file)} volume={1} />
          </Sequence>
        ))}
      {cues(!voice).map(([name, at, vol], i) => (
        <Sequence key={`${name}-${at}-${i}`} from={at} durationInFrames={45} layout="none">
          <Audio src={staticFile(`audio/${name}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
