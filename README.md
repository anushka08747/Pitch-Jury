<div align="center">

# PitchJury

### Face the toughest room before the real one

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge%20Functions-3ECF8E?style=flat&logo=supabase)
![Model](https://img.shields.io/badge/Model-gpt--oss--120b%20(open--weight)-111827?style=flat)
![Cost](https://img.shields.io/badge/Runtime%20cost-free%20tier-16A34A?style=flat)

**A panel of AI reviewers reads your pitch deck, you decide which of their objections stand,<br>and then you defend it, before you walk into the real meeting.**

**[Try it live → pitchjury-zeta.vercel.app](https://pitchjury-zeta.vercel.app)**

Built for **AI Agents for Founders** (HETIC, 2026).

</div>

---

## Why

First-time founders rewrite their deck ten times, show it to friends who say it's great, and only find out what investors really think after the rejection email. Good feedback is slow, scarce and often too polite, and it's least available to founders without a network.

PitchJury gives any founder a tough, specific first review in about five minutes: twelve reviewers with different lenses, every critique tied to a quote from your own deck, and a verdict you have to argue with. It's built for two moments:

- **"Is my deck ready?"** Upload it and find the objection you can't answer while there's still time to fix it.
- **"Is this idea worth building?"** Paste a paragraph instead of a deck. Each reviewer says what would change their mind, which tells you which assumption to test first.

## Try it in 30 seconds

| | |
|---|---|
| **No deck handy?** | On the [live site](https://pitchjury-zeta.vercel.app), click **View a sample report**. It's a saved run, so it opens instantly and uses no AI credits. |
| **Use the demo deck** | [`veritas_ai_pitch.pdf`](veritas_ai_pitch.pdf) is a fictional legal-tech seed deck with deliberate mistakes in it. Upload it and see what the panel catches. |
| **Use your own** | Upload a PDF or paste text. No account is needed. |

---

## How it works

```
 Upload PDF / paste text
          │
          ▼
 ┌──────────────────────────────────────────┐
 │ HUMAN CHECKPOINT 1 · Brief the panel     │  choose who reviews (min 6),
 │ nothing is sent to the AI until approval │  add a "stress-test this" focus
 └──────────────────────────────────────────┘
          │
          ▼
 Up to 12 reviewers read the deck independently
 (structured JSON: score, sentiment, kill criteria, quoted section critiques,
  sharpest objection, what would change my mind)
          │
          ▼
 ┌──────────────────────────────────────────┐
 │ HUMAN CHECKPOINT 2 · Review the findings │  for each sharpest objection:
 │ the run pauses; no verdict exists yet    │  Accept · Dispute (+ rebuttal) ·
 └──────────────────────────────────────────┘  Already addressed
          │
          ▼
 Synthesis: must rule on every dispute against the deck text
 ("founder_correct" → objection dropped · "objection_stands" → kept, marked contested)
          │
          ├──▶ Report: score, per-reviewer verdicts, "Your review" card with each ruling
          ├──▶ Deep analysis: kill criteria, archetype split, themes, strategic verdict
          └──▶ Defence room: opens on the disputes that still stand; 5 live exchanges
```

### Human in the loop, by design

The checkpoints are part of the agent's control flow, not a confirmation dialog. The run stops at each one.

1. **Before the run: brief the panel.** You see who will read your deck, deselect anyone irrelevant, and can name one thing to stress-test. That focus goes into every reviewer's prompt. Each reviewer must address it, but chooses their sharpest objection independently, so one question can't take over the whole review.
2. **Before the verdict: review the findings.** You see every reviewer's score and sharpest objection, with the quote it rests on, before anything is aggregated. You accept, dispute (a rebuttal is required) or mark it as already addressed.
3. **The AI must answer you, not obey you.** The synthesis step has to return a ruling for every disputed or "addressed" item, checked against the document. If the deck backs you, the objection is dropped from the consensus. If you only disagreed, it stands and is marked as contested. In testing it accepted a correct rebuttal (a reviewer had quoted a "2M documents" claim that wasn't in the deck) and rejected a weak one ("the slide states the benchmark" is not a methodology).
4. **The defence room continues the argument.** It opens on the disputes the panel didn't accept, and at least one reviewer always pushes back.

Your decisions are saved with the session (`human_review_json`) and shown in the report, so anyone reading it can see what you changed and how the panel ruled.

### Accessible to every founder (Equal Access to AI)

- **Open-weight model on a free tier.** Every AI call runs on **`gpt-oss-120b`** (open weights, Apache 2.0) through **Cerebras' free tier**. No paid credits are used at runtime.
- **Swappable provider.** The edge function speaks the OpenAI-compatible API, so moving to Groq, OpenRouter, a local vLLM or Ollama is a matter of changing environment variables (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`), not code.
- **No account, no install, no paywall.** It runs in any modern browser. The sample report uses no AI calls at all.
- **Frugal by measurement.** A full run is **15 model calls, about 85k tokens and about 5 minutes**. The free tier's 1M tokens a day covers roughly a dozen full reviews. To keep it that low:
  - every call has a `max_tokens` budget;
  - the synthesis prompts get a compacted view of the reviews (about 28% smaller);
  - reviewer calls are staggered to stay under the per-minute limits;
  - arithmetic (mean, weighted score, standard deviation) is done in code, not by the model.
- **Plain language.** The output is plain-English critique, not jargon: every point comes with the sentence it's about.

---

## The panels

| Panel | Reviewers | Archetypes |
|---|---|---|
| **Seed Investors** | 12 | YC Partner, Angel Investor, First-Cheque VC, Devil's Advocate, Technical Co-Investor, Market Skeptic |
| **Series A Investors** | 10 | Lead Partner, Associate, Portfolio Founder, Market Skeptic, Operational Partner |
| **Enterprise Buyers** | 10 | VP Engineering, CFO, CISO, Procurement Lead, End User |
| **Hiring Managers** | 9 | Engineering Manager, HR Screener, Peer Teammate, Skip Director, Recruiter |

Each reviewer has a name, background, evaluation lens and influence weight. Harshness can be set to **Constructive**, **Direct** or **Brutal**.

## What you get

- **Report.** An animated score reveal, each reviewer's verdict in their own voice, the sharpest objection with its quote, a section-by-section critique, "what would change my mind", consensus objections, and your review with the panel's rulings.
- **Deep analysis.** Score overview (mean, weighted, spread), sentiment distribution, proceed rate, weighted approval likelihood, kill-criteria frequency, archetype scores, NPS, panel alignment, key themes, archetype divergence, strengths, and a strategic verdict with its key blocker.
- **Defence room.** A five-exchange Q&A with the named reviewers. A reviewer may change their view only when you give a specific, checkable fact that isn't in the deck.

## Does it actually catch things?

We tested it on [`veritas_ai_pitch.pdf`](veritas_ai_pitch.pdf), a fictional deck with planted mistakes, using the Seed Investors panel on the live site. The table shows how many of the 12 reviewers raised each mistake:

| Planted mistake | Caught by |
|---|---|
| SOM: 5,000 customers × $200/month ≈ $12M a year, not the $1B claimed | 12 / 12 |
| Vague traction ("$2.4M contracts reviewed", 30-day "retention") | 11 / 12 |
| 94.3% accuracy claim with no method | 11 / 12 |
| "2M+ documents" training data: source, licensing, moat | 6 / 12 |
| Customers × price don't produce the stated ARR | 2 / 12, as their sharpest objection, with the arithmetic |
| Competitors (Kira, Luminance) are AI tools too | 4 / 12 |
| Go-to-market milestones contradict the Ask (100 vs 1,000 paid customers) | 1 / 12, stated explicitly |
| Security/compliance, legal liability, unsourced statistics, NDA details | 1–3 / 12 each |

The arithmetic mistakes between slides were caught only after we added a rule telling reviewers to cross-check numbers between sections; the first run missed them. Results vary from run to run.

---

## Responsible AI

- **It's a rehearsal, not a judgement.** The reviewers are synthetic. They don't represent real investors, and a score isn't a prediction of whether you'll raise. Use it to find questions, not to decide whether to quit.
- **Known failure modes.**
  - Reviewers can misread or invent details. In testing, one quoted a claim that wasn't in the deck; checkpoint 2 exists to catch exactly that.
  - The model's arithmetic is unreliable, so scores are computed in code.
  - Subtle domain issues (legal, regulatory) are caught less consistently than numeric contradictions.
  - Scores vary between runs.
- **Bias.** The personas encode archetypes (YC partner, CFO, recruiter…) and the model's own assumptions about what "good" looks like. That tends to favour conventional, US-style venture pitches. The panel is deliberately mixed (a devil's advocate, technical and market specialists) and every critique must quote the document, but it isn't a neutral judge.
- **The human stays in control.** Nothing runs before you approve the brief, no verdict exists before you review the findings, and the report shows every decision you made and how the panel ruled on it.
- **Your data.** The deck text and results are stored in a Supabase `sessions` table to power the report and share links. **This is a hackathon prototype: there are no accounts, and stored sessions are not access-controlled.** Don't upload confidential material. The text is sent to the model provider (Cerebras) for processing.

## AI-use declaration

| Where | What | Why |
|---|---|---|
| **At runtime** | `gpt-oss-120b` (open-weight) on Cerebras' free tier | Every reviewer, synthesis and defence-room response |
| **Building the app** | Miaoda (an AI app builder) for the original scaffold; Claude Code for the hackathon work (model swap, human checkpoints, UI redesign, testing) | Development |
| **Persona art** | 39 images come from the original build; 6 were generated with Gemini 2.5 Flash Image ([`scripts/generate-persona-images.mjs`](scripts/generate-persona-images.mjs)) to match their style | Visuals |
| **Demo video** | Gemini text-to-speech for the voiceover ([`scripts/generate-voiceover.mjs`](scripts/generate-voiceover.mjs)) | Submission video only; the app never calls Gemini |

---

## Architecture

**Frontend.** React 18 + TypeScript, Vite (rolldown), Tailwind with shadcn/Radix components (claymorphism theme, light and dark), React Router v7. PDF text is extracted server-side by the `extract-pdf` Edge Function (`pdfjs-dist` in Deno); scanned decks without a text layer can be pasted as text.

For the full picture, with flow diagrams of the pipeline, both human checkpoints, the model proxy and the data model, see [architecture.md](architecture.md).

**Backend.** Supabase Postgres stores sessions. Two Supabase Edge Functions:

- `ai-action` is a provider-agnostic, OpenAI-compatible proxy. It:
  - enforces a `max_tokens` budget (256–20,000 per call);
  - turns on JSON mode only when asked;
  - backs off on 429s (honouring `Retry-After`);
  - retries once without JSON mode if the provider rejects it.
- `extract-pdf` does server-side PDF extraction.

The site is hosted on Vercel (static build plus a single-page-app rewrite).

**State.** The whole flow lives in [`src/contexts/SessionContext.tsx`](src/contexts/SessionContext.tsx):

| Function | What it does |
|---|---|
| `runFocusGroup()` | The reviewer calls (staggered, batches of 3, client retries). It needs at least 60% of the panel (minimum 5) to respond, then stops at checkpoint 2. |
| `finalizeReport()` | Runs the synthesis with the founder's review. |
| `loadSampleReport()` | The token-free sample. |

## Run it yourself

**Prerequisites:** Node 20+, pnpm, a Supabase project, and an OpenAI-compatible API key. The live app uses a free Cerebras key.

```bash
git clone https://github.com/anushka08747/Pitch-Jury.git
cd Pitch-Jury
pnpm install
cp .env.example .env            # then set your own Supabase URL + publishable/anon key
```

```bash
# Database + functions (Supabase CLI)
npx supabase link --project-ref <your-project-ref>
npx supabase db push                                  # migrations 00001–00005
npx supabase secrets set LLM_API_KEY=<your-key> \
  LLM_BASE_URL=https://api.cerebras.ai/v1 LLM_MODEL=gpt-oss-120b
npx supabase functions deploy ai-action
npx supabase functions deploy extract-pdf
```

```bash
npx vite --host 127.0.0.1        # dev server → http://127.0.0.1:5173
pnpm run build                   # production build → dist/
```

`supabase/config.toml` turns off JWT checks on both functions, because new-style publishable keys aren't JWTs. Any OpenAI-compatible provider works: set `LLM_BASE_URL` and `LLM_MODEL` accordingly. Keep `max_tokens` budgets in mind on providers with low per-minute token limits.

## Project structure

```
src/
├── pages/
│   ├── LandingPage.tsx          # "/"; hero, live sample preview, how it works
│   ├── SetupPage.tsx            # "/app"; upload, panel, harshness, both checkpoints
│   ├── ReportPage.tsx           # score reveal, verdicts, your review + rulings
│   ├── DeepAnalysisPage.tsx     # statistics, themes, strategic verdict
│   ├── DefenceRoomPage.tsx      # live Q&A, opens on open disputes
│   └── ShareableCardPage.tsx    # share card
├── components/checkpoints/
│   ├── BriefPanelDialog.tsx     # human checkpoint 1
│   ├── FindingsReview.tsx       # human checkpoint 2
│   └── HumanReviewSummary.tsx   # decisions + panel rulings in the report
├── contexts/SessionContext.tsx  # session state, prompts, AI pipeline
└── lib/personas.ts              # 41 reviewers across 4 panels
supabase/
├── functions/ai-action/         # OpenAI-compatible LLM proxy
├── functions/extract-pdf/
└── migrations/                  # sessions table, grants, human_review_json
public/sample/airbnb-report.json # saved run behind "View a sample report"
scripts/                         # persona-image and voiceover generators
```

## License

[MIT](LICENSE)
