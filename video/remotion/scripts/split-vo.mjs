// Splits ONE voice-over file (all 8 lines with ~1.5 s pauses between them) into vo-1..8.wav
// and updates src/vo.json with the measured lengths.
// Usage: node scripts/split-vo.mjs <path-to-downloaded.mp3>
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const ROOT = join(import.meta.dirname, "..");
const AUDIO = join(ROOT, "public/audio");
const SR = 44100, N_LINES = 8, FPS = 30;
const BUDGET = [130, 249, 279, 249, 324, 219, 144, 146]; // frames available per scene (see src/Main.tsx)

const input = process.argv[2];
if (!input) { console.error("usage: node scripts/split-vo.mjs <file.mp3>"); process.exit(1); }
const tmp = join(mkdtempSync(join(tmpdir(), "vo-")), "all.wav");
execFileSync("npx", ["remotion", "ffmpeg", "-v", "error", "-i", input, "-ac", "1", "-ar", String(SR), "-c:a", "pcm_s16le", "-f", "wav", tmp, "-y"], { cwd: ROOT });

const buf = readFileSync(tmp);
let off = 12; while (buf.toString("ascii", off, off + 4) !== "data") off += 8 + buf.readUInt32LE(off + 4);
const pcm = new Int16Array(buf.buffer.slice(buf.byteOffset + off + 8, buf.byteOffset + off + 8 + buf.readUInt32LE(off + 4)));

// RMS per 10 ms window
const WIN = SR / 100, n = Math.floor(pcm.length / WIN), rms = new Float32Array(n);
for (let w = 0; w < n; w++) { let s = 0; for (let k = 0; k < WIN; k++) { const v = pcm[w * WIN + k] / 32768; s += v * v; } rms[w] = Math.sqrt(s / WIN); }
const peak = Math.max(...rms), TH = peak * 0.04;

// silent runs (>= 0.45 s), pick the 7 longest as cut points
const runs = [];
for (let w = 0, start = -1; w <= n; w++) {
  const quiet = w < n && rms[w] < TH;
  if (quiet && start < 0) start = w;
  if (!quiet && start >= 0) { if (w - start >= 45 && start > 0 && w < n) runs.push({ a: start, b: w }); start = -1; }
}
if (runs.length < N_LINES - 1) { console.error(`found only ${runs.length + 1} parts; need ${N_LINES}. Make sure the pauses are there.`); process.exit(1); }
const cuts = runs.sort((x, y) => (y.b - y.a) - (x.b - x.a)).slice(0, N_LINES - 1).sort((x, y) => x.a - y.a);

// segment bounds, trimmed to speech with small padding
const first = rms.findIndex((v) => v >= TH), last = n - 1 - [...rms].reverse().findIndex((v) => v >= TH);
const bounds = [];
let s = first;
for (const c of cuts) { bounds.push([s, c.a]); s = c.b; }
bounds.push([s, last + 1]);

const clips = [];
bounds.forEach(([a, b], i) => {
  const from = Math.max(0, (a - 4) * WIN), to = Math.min(pcm.length, (b + 8) * WIN);
  const seg = pcm.subarray(from, to);
  const out = Buffer.alloc(44 + seg.length * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + seg.length * 2, 4); out.write("WAVE", 8); out.write("fmt ", 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28);
  out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(seg.length * 2, 40);
  Buffer.from(seg.buffer, seg.byteOffset, seg.byteLength).copy(out, 44);
  const file = `vo-${i + 1}.wav`;
  writeFileSync(join(AUDIO, file), out);
  const frames = Math.ceil((seg.length / SR) * FPS);
  clips.push({ file: `audio/${file}`, frames });
  console.log(`${file}  ${(seg.length / SR).toFixed(2)}s  ${frames}/${BUDGET[i]} frames${frames > BUDGET[i] ? "  <-- TOO LONG" : ""}`);
});
writeFileSync(join(ROOT, "src/vo.json"), JSON.stringify({ voice: process.argv[3] || "ElevenLabs (web)", clips }, null, 2) + "\n");
console.log("wrote src/vo.json");
