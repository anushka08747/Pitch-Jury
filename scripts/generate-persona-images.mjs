// One-off asset generator (dev time only, never called by the app at runtime).
// Generates the 6 persona/panel images that have no existing art, using the
// existing cartoon PNGs in public/personas/ as style references.
//
// Usage:  node scripts/generate-persona-images.mjs [--force]
// Needs:  GEMINI_API_KEY in .env.local (git-ignored, not uploaded to Vercel).
// Optional: GEMINI_IMAGE_MODEL (default gemini-2.5-flash-image).

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "public", "personas");
const OUT = path.join(SRC, "generated");
const force = process.argv.includes("--force");
// --only=a.png,b.png regenerates just those files (implies --force for them).
const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);

try {
  process.loadEnvFile(path.join(ROOT, ".env.local"));
} catch {
  // fall back to the shell environment
}
const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
if (!KEY) {
  console.error("GEMINI_API_KEY not found in .env.local or the environment.");
  process.exit(1);
}

const STYLE =
  "Match the reference images' art style exactly: clean cartoon illustration with bold dark outlines, " +
  "soft cel shading, friendly expressive faces, muted business-casual colours, plain solid black background. " +
  "No extra text, logos or watermarks except where asked.";

const PERSONA = (desc, label) =>
  `${STYLE}\nDraw ONE new full-body standing character, same proportions and framing as the references ` +
  `(feet visible, character centred, tall portrait canvas). Character: ${desc}. ` +
  `Above the head, a small white rectangular name banner with dark bold text reading exactly "${label}", ` +
  `in the same position and style as the banners in the references.`;

const COVER = (desc) =>
  `${STYLE}\nDraw a wide group illustration of the characters shown in the reference images, standing side by side ` +
  `as a panel, slightly smaller so all fit, full bodies visible. Keep each character recognisably the same as their reference ` +
  `but REMOVE all name banners: no text anywhere. Draw EXACTLY one figure per reference image — each person appears once, ` +
  `never duplicated. Devices (tablets, phones, laptops) must be plain and unbranded: no Apple or any other brand logos. ` +
  `Scene note: ${desc}.`;

const JOBS = [
  {
    file: "op_p1.png",
    aspect: "9:16",
    refs: ["lead_partner.png", "cfo.png"],
    prompt: PERSONA(
      "Sandra Collins, a confident woman in her 40s, operational partner at a VC fund, smart navy blazer, " +
        "holding a clipboard with a milestone checklist and a small gantt chart",
      "Operational Partner",
    ),
  },
  {
    file: "op_p2.png",
    aspect: "9:16",
    refs: ["portfolio_founder.png", "associate.png"],
    prompt: PERSONA(
      "Kevin Zhang, an approachable man in his late 30s, VP of Portfolio Success, rolled-up shirt sleeves and vest, " +
        "holding a tablet showing a growth dashboard, one hand giving a helpful gesture",
      "Operational Partner",
    ),
  },
  {
    file: "seed_investors.png",
    aspect: "16:9",
    refs: ["yc_partner.png", "angel.png", "first_cheque.png", "market_skeptic.png"],
    prompt: COVER("an early-stage seed investor panel"),
  },
  {
    file: "series_a_investors.png",
    aspect: "16:9",
    refs: ["lead_partner.png", "associate.png", "portfolio_founder.png", "tech_coinvestor.png"],
    prompt: COVER("a Series A venture capital partnership panel"),
  },
  {
    file: "enterprise_buyers.png",
    aspect: "16:9",
    refs: ["ciso.png", "cfo.png", "procurement.png", "end_user.png"],
    prompt: COVER("an enterprise software buying committee"),
  },
  {
    file: "hiring_managers.png",
    aspect: "16:9",
    refs: ["eng_manager.png", "vp_eng.png", "recruiter.png", "hr_screener.png"],
    prompt: COVER("a tech company hiring panel"),
  },
];

function refPart(name) {
  const buf = fs.readFileSync(path.join(SRC, name));
  // The originals are JPEG data despite the .png extension.
  const mime = buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : "image/png";
  return { inline_data: { mime_type: mime, data: buf.toString("base64") } };
}

async function generate(job) {
  const body = {
    contents: [{ role: "user", parts: [...job.refs.map(refPart), { text: job.prompt }] }],
    generationConfig: {
      responseModalities: ["IMAGE"],
      imageConfig: { aspectRatio: job.aspect },
    },
  };
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify(body),
    },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${data?.error?.message || JSON.stringify(data).slice(0, 300)}`);
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const img = parts.find((p) => p.inlineData || p.inline_data);
  if (!img) {
    const reason = data?.candidates?.[0]?.finishReason || "no image part";
    throw new Error(`No image returned (${reason})`);
  }
  const inline = img.inlineData || img.inline_data;
  return Buffer.from(inline.data, "base64");
}

fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
for (const job of JOBS) {
  const dest = path.join(OUT, job.file);
  if (only.length && !only.includes(job.file)) continue;
  if (fs.existsSync(dest) && !force && !only.length) {
    console.log(`skip  ${job.file} (exists; --force to regenerate)`);
    continue;
  }
  try {
    const buf = await generate(job);
    fs.writeFileSync(dest, buf);
    console.log(`done  ${job.file}  ${(buf.length / 1024).toFixed(0)} KB`);
  } catch (err) {
    failed++;
    console.error(`FAIL  ${job.file}: ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
