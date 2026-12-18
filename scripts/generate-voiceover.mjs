// Generates the demo-video voiceover as an MP3 with Gemini text-to-speech.
//
// Reads the narration from scripts/voiceover-script.txt (one section per "## " heading),
// voices each section separately (so a failure only re-does one section), joins them with a short
// pause, and writes an MP3. GEMINI_API_KEY is read from .env.local and never printed.
//
// Usage:
//   node scripts/generate-voiceover.mjs [--voice=Charon] [--out=voiceover.mp3] [--pause=0.7]
//                                       [--model=gemini-2.5-flash-preview-tts] [--only=3,4]
//   --only voices just those sections (1-based) into voiceover-part-<n>.wav files, for retakes.
//
// This is a local build tool for the submission video; the PitchJury app never calls Gemini.

import fs from "node:fs";
import path from "node:path";
import { Mp3Encoder } from "@breezystack/lamejs";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.join("=") || "true"];
  }),
);
const VOICE = args.voice || "Charon";
const MODEL = args.model || "gemini-2.5-flash-preview-tts";
const OUT = path.resolve(root, args.out || "voiceover.mp3");
const PAUSE_S = Number(args.pause ?? 0.7);
const ONLY = args.only ? args.only.split(",").map(Number) : null;
const RATE = 24000; // Gemini TTS returns 16-bit mono PCM at 24 kHz

// Delivery note sent with every section, so the voice stays consistent across calls.
const STYLE =
  "Read the following as the narrator of a short product demo video for first-time startup founders. " +
  "Warm, confident and conversational, at a natural, unhurried pace, with a brief pause at each full stop. " +
  "Read numbers naturally. Say only the text after the colon:";

try {
  process.loadEnvFile(path.join(root, ".env.local"));
} catch {}
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) {
  console.error("GEMINI_API_KEY is missing from .env.local");
  process.exit(1);
}

process.on("uncaughtException", (e) => {
  console.error(`\n${e.message}`);
  if (/\b402\b|prepayment|billing/i.test(e.message))
    console.error(
      "Fix: this key's Google project has no credit left. Create a key in a NEW project at https://aistudio.google.com/apikey " +
        "(free tier, no billing), put it in .env.local as GEMINI_API_KEY, and run again.",
    );
  process.exit(1);
});

const sections = fs
  .readFileSync(path.join(root, "scripts/voiceover-script.txt"), "utf8")
  .split(/\r?\n/)
  .filter((l) => !l.startsWith("#") || l.startsWith("## "))
  .join("\n")
  .split(/^## .*$/m)
  .map((s) => s.trim().replace(/\s*\n\s*/g, " "))
  .filter(Boolean);

async function speak(text, n) {
  const body = {
    contents: [{ parts: [{ text: `${STYLE} ${text}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
    },
  };
  for (const wait of [0, 5, 15, 30, 60]) {
    if (wait) {
      console.log(`  section ${n}: retrying in ${wait}s`);
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 429 || res.status >= 500) continue;
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${json.error?.message || res.statusText}`);
    const data = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
    if (!data) continue; // occasionally returns text instead of audio; retry
    return Buffer.from(data, "base64");
  }
  throw new Error(`section ${n}: no audio after retries`);
}

const wav = (pcm) => {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
};

function toMp3(pcm) {
  const enc = new Mp3Encoder(1, RATE, 128);
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
  const chunks = [];
  for (let i = 0; i < samples.length; i += 1152) {
    const b = enc.encodeBuffer(samples.subarray(i, i + 1152));
    if (b.length) chunks.push(Buffer.from(b));
  }
  chunks.push(Buffer.from(enc.flush()));
  return Buffer.concat(chunks);
}

console.log(`${sections.length} sections · voice ${VOICE} · model ${MODEL}`);
const pause = Buffer.alloc(Math.round(PAUSE_S * RATE) * 2);
const parts = [];
for (let i = 0; i < sections.length; i++) {
  const n = i + 1;
  if (ONLY && !ONLY.includes(n)) continue;
  const pcm = await speak(sections[i], n);
  console.log(`  section ${n}: ${(pcm.length / 2 / RATE).toFixed(1)}s`);
  if (ONLY) fs.writeFileSync(path.resolve(root, `voiceover-part-${n}.wav`), wav(pcm));
  parts.push(pcm, pause);
}
if (ONLY) process.exit(0);

const all = Buffer.concat(parts);
fs.writeFileSync(OUT, toMp3(all));
const secs = all.length / 2 / RATE;
console.log(`wrote ${path.relative(root, OUT)} · ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, "0")}`);
