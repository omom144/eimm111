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
// voice-over clips + measured lengths (written by scripts/make-vo-*.{sh,mjs}) — also drive music ducking
const VO_LEN = vo.clips.map((c) => c.frames);

const sfx = (name: string, at: number, vol = 1, key?: string) => (
  <Sequence key={key ?? `${name}-${at}`} from={at} durationInFrames={45} layout="none">
    <Audio src={staticFile(`audio/${name}.wav`)} volume={vol} />
  </Sequence>
);

export const Main: React.FC = () => {
  const s = (i: number) => SCENES[i];
  const voWin = SCENES.map((sc, i) => [sc.from + sc.vo, sc.from + sc.vo + VO_LEN[i]]);
  const musicVol = (f: number) => {
    const inVo = voWin.some(([a, b]) => f >= a - 6 && f <= b + 6);
    const base = interpolate(f, [0, 30, TOTAL - 75, TOTAL], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return base * (inVo ? 0.32 : 0.6);
  };
  const typeClicks = [];
  for (let k = TYPE.start; k < TYPE.end; k += 3) typeClicks.push(sfx("type", s(5).from + k, 0.5, `t${k}`));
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
      {SCENES.map((sc, i) => (
        <Sequence key={sc.id} from={sc.from + sc.vo} durationInFrames={VO_LEN[i] + 10} layout="none">
          <Audio src={staticFile(vo.clips[i].file)} volume={1} />
        </Sequence>
      ))}
      {sfx("click", 70, 0.8)}
      {sfx("hum", 80, 0.7)}
      {sfx("pop", s(3).from + 160, 0.6)}
      {sfx("pop", s(3).from + 186, 0.6)}
      {sfx("beep", s(4).from + CLIMAX_LOCAL, 0.55)}
      {sfx("pop", s(4).from + 268, 0.6)}
      {typeClicks}
      {sfx("pop", s(5).from + TYPE.end + 6, 0.6)}
      {sfx("pop", s(5).from + TYPE.end + 66, 0.7)}
      {[0, 1, 2, 3, 4, 5].map((i) => sfx("pop", s(6).from + Math.round(8 + (i / 5) * 92), 0.45, `f${i}`))}
      {sfx("hum", s(7).from + 30, 0.5)}
    </AbsoluteFill>
  );
};
