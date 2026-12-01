// Generates the 8 voice-over clips with ElevenLabs (multilingual v2, Arabic).
// Key: ELEVENLABS_API_KEY in the environment or in video/remotion/.env (never committed, never printed).
// Optional: ELEVENLABS_VOICE_ID to force a voice. Otherwise picks an Arabic male voice automatically.
// Usage: node scripts/make-vo-elevenlabs.mjs [--list]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = join(import.meta.dirname, "..");
const AUDIO = join(ROOT, "public/audio");
const API = "https://api.elevenlabs.io";

function loadEnv() {
  const p = join(ROOT, ".env");
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"#]*?)"?\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
loadEnv();
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) { console.error("ELEVENLABS_API_KEY is missing (set it in video/remotion/.env)."); process.exit(1); }
const H = { "xi-api-key": KEY, "Content-Type": "application/json" };

// Scene lines (the outro line keeps the trainee's name on screen only).
const LINES = [
  "تخيّل تشوف التيار وهو يمشي داخل السلك!",
  "موقع تفاعلي لمقرر هندسة كهربائية واحد، مبني من الخطة التدريبية المعتمدة.",
  "كل عبارة في وصف المقرر لها وحدة وتجربة وأسئلة: سبع وحدات، ثماني تجارب، وتغطية كاملة.",
  "أمثلة محلولة خطوة بخطوة، ومتحقق منها بمئتين وثمانية وأربعين اختباراً.",
  "وفي المعمل الافتراضي، التيار يتحرك فعلاً. توصّل الأميتر غلط؟ ينبهك قبل ما تخرب الجهاز.",
  "ومساعد اسأل المدرّب يحل مسألتك بالعربي، حتى بدون إنترنت.",
  "حاسبات، واختبارات، وتوثيق للذكاء الاصطناعي.",
  "جرّب الموقع بنفسك من الرابط.",
];
// frames available for each clip = scene length - start offset (see src/Main.tsx)
const BUDGET = [130, 249, 279, 249, 324, 219, 144, 146];

async function api(path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { ...H, ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`${init.method || "GET"} ${path} -> ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r;
}

async function pickVoice() {
  if (process.env.ELEVENLABS_VOICE_ID) return { id: process.env.ELEVENLABS_VOICE_ID, name: "(from ELEVENLABS_VOICE_ID)" };
  const mine = (await (await api("/v1/voices")).json()).voices || [];
  const ar = mine.find((v) => (v.labels?.language === "ar" || /arab|saudi|gulf|khaleeji/i.test(`${v.labels?.accent || ""} ${v.name}`)) && !/female/i.test(v.labels?.gender || ""));
  if (ar) return { id: ar.voice_id, name: ar.name };
  // search the public library for an Arabic male voice, prefer Saudi/Gulf accents
  const lib = (await (await api("/v1/shared-voices?language=ar&gender=male&page_size=40&sort=usage_character_count_1y")).json()).voices || [];
  const pick = lib.find((v) => /saudi|gulf|khaleeji|najdi/i.test(`${v.accent} ${v.description} ${v.name}`)) || lib[0];
  if (!pick) throw new Error("No Arabic voice found; set ELEVENLABS_VOICE_ID.");
  await api(`/v1/voices/add/${pick.public_owner_id}/${pick.voice_id}`, { method: "POST", body: JSON.stringify({ new_name: `EIMM111 VO - ${pick.name}` }) });
  return { id: pick.voice_id, name: `${pick.name} (${pick.accent || "ar"})` };
}

if (process.argv.includes("--list")) {
  const lib = (await (await api("/v1/shared-voices?language=ar&gender=male&page_size=40&sort=usage_character_count_1y")).json()).voices || [];
  for (const v of lib) console.log(`${v.voice_id}  ${v.name}  | ${v.accent} | ${(v.description || "").slice(0, 70)}`);
  process.exit(0);
}

const voice = await pickVoice();
console.log("voice:", voice.name);
const manifest = [];
for (let i = 0; i < LINES.length; i++) {
  const r = await api(`/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`, {
    method: "POST",
    body: JSON.stringify({
      text: LINES[i],
      model_id: "eleven_multilingual_v2",
      language_code: "ar",
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true, speed: 1.0 },
    }),
  }).catch(async (e) => {
    // some accounts/models reject language_code; retry without it
    if (!/language_code/.test(String(e))) throw e;
    return api(`/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`, { method: "POST", body: JSON.stringify({ text: LINES[i], model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true } }) });
  });
  const file = `vo-${i + 1}.mp3`;
  writeFileSync(join(AUDIO, file), Buffer.from(await r.arrayBuffer()));
  const secs = parseFloat(execFileSync("npx", ["remotion", "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(AUDIO, file)], { cwd: ROOT }).toString());
  const frames = Math.ceil(secs * 30);
  manifest.push({ file: `audio/${file}`, frames });
  console.log(`${file}  ${secs.toFixed(2)}s  ${frames}/${BUDGET[i]} frames${frames > BUDGET[i] ? "  <-- TOO LONG" : ""}`);
}
writeFileSync(join(ROOT, "src/vo.json"), JSON.stringify({ voice: voice.name, clips: manifest }, null, 2) + "\n");
console.log("wrote src/vo.json");
