# PitchJury Architecture

This document explains how PitchJury is put together: what runs where, how a review moves through the system, where the two human checkpoints sit in the control flow, and what gets stored. It is written for developers who want to run, change or extend the project, and for judges who want to see how the agent works under the hood.

All diagrams are [Mermaid](https://mermaid.js.org/) and render directly on GitHub.

---

## Contents

1. [System overview](#1-system-overview)
2. [Components](#2-components)
3. [End-to-end flow](#3-end-to-end-flow)
4. [The session state machine](#4-the-session-state-machine)
5. [Human checkpoint A: brief the panel](#5-human-checkpoint-a-brief-the-panel)
6. [The panel run: batched persona calls](#6-the-panel-run-batched-persona-calls)
7. [Human checkpoint B: review the findings](#7-human-checkpoint-b-review-the-findings)
8. [Synthesis: what the model does and what code does](#8-synthesis-what-the-model-does-and-what-code-does)
9. [The defence room](#9-the-defence-room)
10. [The `ai-action` model proxy](#10-the-ai-action-model-proxy)
11. [Data model](#11-data-model)
12. [Personas and panels](#12-personas-and-panels)
13. [Sample report mode](#13-sample-report-mode)
14. [Deployment and configuration](#14-deployment-and-configuration)
15. [Cost and rate-limit budget](#15-cost-and-rate-limit-budget)
16. [Security and privacy](#16-security-and-privacy)
17. [Extending PitchJury](#17-extending-pitchjury)

---

## 1. System overview

PitchJury has three parts:

- a **static React single-page app** hosted on Vercel;
- **Supabase** for the database (one `sessions` table) and two Deno **Edge Functions**;
- an **OpenAI-compatible model endpoint**, by default Cerebras' free tier running the open-weight `gpt-oss-120b`.

The browser orchestrates the agent. It decides which reviewers run, when to pause for the founder, and when to synthesise. The Edge Functions keep secrets off the client: the model API key lives only in Supabase.

```mermaid
flowchart LR
    U(["Founder<br/>(browser)"])

    subgraph Vercel["Vercel (static hosting)"]
        SPA["React SPA<br/>Vite build in dist/"]
    end

    subgraph Supabase["Supabase project"]
        direction TB
        EF1["Edge Function<br/>extract-pdf"]
        EF2["Edge Function<br/>ai-action"]
        DB[("Postgres<br/>sessions table")]
    end

    LLM["OpenAI-compatible endpoint<br/>Cerebras free tier<br/>gpt-oss-120b"]

    U -->|"loads app"| SPA
    SPA -->|"PDF bytes"| EF1
    SPA -->|"prompt + max_tokens"| EF2
    EF2 -->|"chat/completions<br/>(LLM_API_KEY)"| LLM
    SPA <-->|"supabase-js<br/>(publishable key)"| DB
```

| Concern | Where it lives |
|---|---|
| UI, routing, orchestration, human checkpoints | Browser (`src/`) |
| Score arithmetic and statistics | Browser (`src/contexts/SessionContext.tsx`) |
| PDF text extraction | `supabase/functions/extract-pdf` |
| Model calls, token caps, retries | `supabase/functions/ai-action` |
| Persistence | Supabase Postgres, `public.sessions` |
| Model API key | Supabase secret `LLM_API_KEY` (never in the client bundle) |

---

## 2. Components

```mermaid
flowchart TB
    subgraph Pages["src/pages"]
        LP["LandingPage<br/>/"]
        SP["SetupPage<br/>/app"]
        RP["ReportPage<br/>/report"]
        DA["DeepAnalysisPage<br/>/analysis"]
        DR["DefenceRoomPage<br/>/defence"]
        SC["ShareableCardPage<br/>/card/:id"]
    end

    subgraph Checkpoints["src/components/checkpoints"]
        BP["BriefPanelDialog<br/>(checkpoint A)"]
        FR["FindingsReview<br/>(checkpoint B)"]
        HR["HumanReviewSummary<br/>(rulings in report)"]
    end

    subgraph State["src/contexts"]
        SCX["SessionContext<br/>runFocusGroup · finalizeReport<br/>loadSampleReport · addDefenceMessage<br/>generateShareableCard"]
    end

    subgraph Lib["src/lib"]
        PER["personas.ts<br/>4 panels"]
        PDF["pdf-ocr.ts<br/>extractTextFromPdf()"]
    end

    DBC["src/db/supabase.ts<br/>supabase-js client"]

    SP --> BP
    SP --> FR
    RP --> HR
    SP --> PDF
    LP & SP & RP & DA & DR & SC --> SCX
    SCX --> PER
    SCX --> DBC
    DR -->|"direct fetch"| AIA[["ai-action"]]
    SCX -->|"callAiAction()"| AIA
    PDF -->|"fetch"| EXT[["extract-pdf"]]
```

**Key files**

| File | Responsibility |
|---|---|
| `src/contexts/SessionContext.tsx` | The agent's state machine and every prompt except the defence room's. Holds the session in React state and mirrors it to Supabase. |
| `src/components/checkpoints/BriefPanelDialog.tsx` | Checkpoint A: the roster (minimum 6 reviewers), harshness and the optional stress-test focus. |
| `src/components/checkpoints/FindingsReview.tsx` | Checkpoint B: Accept / Dispute / Already addressed for every reviewer's sharpest objection. |
| `src/components/checkpoints/HumanReviewSummary.tsx` | Shows the founder's decisions and the panel's ruling on each one in the report. |
| `src/pages/DefenceRoomPage.tsx` | The live five-exchange defence; builds its own prompt and calls `ai-action` directly. |
| `src/lib/personas.ts` | Persona definitions: background, evaluation lens, archetype and weight. |
| `src/lib/pdf-ocr.ts` | Sends the PDF to `extract-pdf` and returns the text. |
| `supabase/functions/ai-action/index.ts` | Provider-agnostic model proxy. |
| `supabase/functions/extract-pdf/index.ts` | Server-side text extraction with `pdfjs-dist` in Deno. |
| `supabase/migrations/*.sql` | Schema, RLS policies and grants. |

---

## 3. End-to-end flow

One full review, from upload to defence. The two checkpoints are hard stops: the code does not continue until the founder acts.

```mermaid
sequenceDiagram
    autonumber
    actor F as Founder
    participant App as React SPA
    participant X as extract-pdf
    participant DB as Postgres (sessions)
    participant AI as ai-action
    participant M as gpt-oss-120b

    F->>App: Upload PDF (or paste text)
    App->>X: POST PDF bytes
    X-->>App: { text, pageCount }
    F->>App: Edit text, choose room and harshness

    rect rgba(124, 92, 255, 0.12)
    note over F,App: Human checkpoint A
    App->>F: BriefPanelDialog: roster, focus question
    F->>App: Approve (nothing sent to the model before this)
    end

    App->>DB: insert session (text, panel, harshness)
    loop Batches of 3 reviewers, 1.5 s apart
        App->>AI: persona prompt (max_tokens 6000, JSON)
        AI->>M: chat/completions
        M-->>AI: JSON review
        AI-->>App: { text }
    end
    App->>DB: update simulation_outputs, all_roast_outputs
    App-->>F: awaitingReview = true

    rect rgba(124, 92, 255, 0.12)
    note over F,App: Human checkpoint B
    App->>F: FindingsReview: every sharpest objection
    F->>App: Accept / Dispute + rebuttal / Already addressed
    end

    App->>DB: update human_review_json
    App->>AI: aggregate prompt + founder's decisions (max_tokens 14000)
    AI-->>App: quantitative analysis + founder_review_response
    note over App: Scores, std dev and alignment recomputed in code
    App->>DB: update aggregate_score, quantitative_analysis, ...
    App->>AI: deep-analysis prompt + founder's decisions (max_tokens 14000)
    AI-->>App: themes, divergence, strengths, strategic verdict
    App->>DB: update deep_analysis_json
    App-->>F: Report, then Deep Analysis

    loop Up to 5 exchanges
        F->>App: Defence message
        App->>AI: panel + transcript + disputed objections
        AI-->>App: 2 to 3 named reviewers respond
        App->>DB: update defence_transcript
    end
    App->>AI: share-card prompt
    App->>DB: update share_url
    App-->>F: /card/:sessionId
```

---

## 4. The session state machine

The whole agent is driven by a single `SessionData` object in `SessionContext`. The flags `isLoading`, `awaitingReview` and `isSample`, plus which result fields are filled, decide what `SetupPage` renders.

```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty --> HasText: setDocumentText()
    HasText --> PanelChosen: selectAudience()
    PanelChosen --> Briefing: open BriefPanelDialog

    state "Checkpoint A" as Briefing
    Briefing --> PanelChosen: cancel
    Briefing --> Reviewing: approve → runFocusGroup()

    state "Panel reviewing (isLoading)" as Reviewing
    Reviewing --> AwaitingReview: all reviews in
    Reviewing --> Error: too few valid reviews

    state "Checkpoint B (awaitingReview)" as AwaitingReview
    AwaitingReview --> Synthesising: confirm → finalizeReport()

    state "Synthesising (isLoading)" as Synthesising
    Synthesising --> Reported: quantitative + deep analysis saved
    Synthesising --> Error: synthesis failed

    Reported --> Defending: /defence
    Defending --> Defending: addDefenceMessage()
    Defending --> Shared: generateShareableCard()
    Reported --> Shared

    Empty --> Sample: loadSampleReport()
    Sample --> AwaitingReview: pre-filled, locked decisions
    Error --> PanelChosen: retry
    Shared --> Empty: resetSession()
```

The session lives in React memory. Supabase is written to as the run progresses, so the share card (`/card/:id`) can be loaded later from the database, but a page reload in the middle of a run starts over.

---

## 5. Human checkpoint A: brief the panel

Before any model call, the founder sees exactly who will read the document and what they will be asked.

```mermaid
flowchart TD
    A["Text extracted and editable"] --> B["Choose room<br/>Seed · Series A · Enterprise · Hiring"]
    B --> C["Choose harshness<br/>Constructive · Direct · Brutal"]
    C --> D{{"BriefPanelDialog"}}
    D --> E["Review roster<br/>deselect irrelevant reviewers"]
    E --> F{"≥ 6 reviewers<br/>selected?"}
    F -- no --> E
    F -- yes --> G["Optional: what should the<br/>panel stress-test?"]
    G --> H{"Founder approves?"}
    H -- no --> B
    H -- yes --> I["runFocusGroup({ personaKeys, focus })"]

    style D fill:#efe9ff,stroke:#7c5cff
    style H fill:#efe9ff,stroke:#7c5cff
```

The stress-test focus is injected into every persona prompt with one constraint: each reviewer must address it in a section critique, but must choose its **sharpest objection independently**. Without that rule, every reviewer made the focus question its sharpest objection, and checkpoint B showed the same point twelve times.

---

## 6. The panel run: batched persona calls

`runFocusGroup()` sends one prompt per selected reviewer. Free-tier rate limits are per minute, so the calls are batched and retried.

```mermaid
flowchart TD
    S["runFocusGroup()"] --> INS["Insert session row"]
    INS --> SPLIT["Split reviewers into<br/>batches of 3"]
    SPLIT --> BATCH["Next batch"]
    BATCH --> PAR["Promise.all: 3 persona calls<br/>max_tokens 6000 · JSON mode · 120 s timeout"]
    PAR --> OK{"Parsed JSON?"}
    OK -- yes --> KEEP["Keep SimulationOutput"]
    OK -- "no / error" --> RETRY{"Attempt ≤ 2?"}
    RETRY -- yes --> WAIT["Wait attempt × 2 s"] --> PAR
    RETRY -- no --> DROP["Drop this reviewer"]
    KEEP & DROP --> MORE{"More batches?"}
    MORE -- yes --> PAUSE["Pause 1.5 s"] --> BATCH
    MORE -- no --> ENOUGH{"≥ 60% of panel<br/>(min 5) responded?"}
    ENOUGH -- no --> FAIL(["Error: simulation incomplete"])
    ENOUGH -- yes --> SAVE["Save simulation_outputs<br/>and all_roast_outputs"]
    SAVE --> STOP(["awaitingReview = true<br/>run stops here"])

    style STOP fill:#efe9ff,stroke:#7c5cff
```

**Persona prompt contract.** Each reviewer returns typed JSON:

| Group | Fields |
|---|---|
| Quantitative | `score` (1–10), `confidence`, `investment_or_approval_likelihood`, `would_proceed_to_next_step`, eight `kill_criteria_triggered` booleans, `sentiment`, `nps_equivalent`, `willingness_to_pay_signal` |
| Qualitative | `verdict`, `score_rationale`, `sharpest_objection { quote, objection }`, `section_breakdown[] { section, quote, critique }`, `what_would_change_my_mind` |

**Prompt rules that matter**

- **Quote first.** Every critique must quote the document before criticising it.
- **Typed placeholders.** Templates use `<integer 1-10>`, never example values. With example values, the model copied them verbatim (every reviewer scored 6/10).
- **Cross-check across slides.** Reviewers must work out implied figures (for example, customers × price against stated ARR) and compare milestones across sections. This moved planted cross-slide contradictions from 0 catches to 1–2.
- **Independent sharpest objection**, as described in section 5.

Model output goes through `cleanJson()`, which strips code fences and extracts the outermost JSON object before `JSON.parse`.

---

## 7. Human checkpoint B: review the findings

When the reviews are in, the run stops. `FindingsReview` lists each reviewer's sharpest objection. No verdict exists yet.

```mermaid
flowchart TD
    R(["awaitingReview"]) --> L["For each reviewer:<br/>sharpest objection + quote + score"]
    L --> D{"Founder decision"}
    D -- Accept --> A["decision: accept"]
    D -- Dispute --> DS["decision: dispute<br/>rebuttal required"]
    D -- "Already addressed" --> AD["decision: addressed<br/>optional note"]
    A & DS & AD --> ALL{"All decided?"}
    ALL -- no --> L
    ALL -- yes --> SUB["HumanReview { focus, items[], reviewed_at }"]
    SUB --> SAVE["Save human_review_json"]
    SAVE --> FIN["finalizeReport(review)"]

    style D fill:#efe9ff,stroke:#7c5cff
```

`humanReviewBlock()` turns the decisions into a prompt section that both synthesis prompts receive:

```
- [DISPUTED] Omar Hassan (Technical Co-Investor): "No methodology for 94.3%..." | founder's rebuttal: "..."
- [ACCEPTED] Priya Desai (Angel Investor): "ARR doesn't add up..."
- [ALREADY ADDRESSED] ... | founder's note: "..."
```

### How a dispute is ruled

The synthesis must return a `founder_review_response` entry for every disputed or "already addressed" item. The outcome is a two-value enum, because a free-text "upheld" was read both ways by the model.

```mermaid
flowchart TD
    I["Disputed or 'already addressed' item"] --> Q{"Does the DOCUMENT<br/>back the founder?"}
    Q -- "yes: the deck contains<br/>the evidence" --> FC["outcome: founder_correct"]
    Q -- "no: the founder only<br/>disagrees or restates" --> OS["outcome: objection_stands"]
    FC --> DROP["Objection dropped from<br/>consensus objections"]
    OS --> KEEP["Objection kept,<br/>marked as contested"]
    KEEP --> ROOM["Defence room opens on it"]
    FC & OS --> RULING["ruling text shown in report<br/>(HumanReviewSummary)"]
```

Only evidence in the document can overturn an objection. A rebuttal on its own cannot, so the founder can correct the AI but can't talk it into agreeing.

---

## 8. Synthesis: what the model does and what code does

`finalizeReport()` makes two model calls. Anything that is arithmetic is done, or redone, in code.

```mermaid
flowchart LR
    subgraph Input
        SO["simulation_outputs<br/>(compacted, ~28% smaller)"]
        HRB["humanReviewBlock()"]
    end

    subgraph Call1["Call 1: aggregate (max_tokens 14000)"]
        AGG["Model returns<br/>consensus objections · kill-criteria frequency<br/>archetype scores · sentiment · NPS<br/>founder_review_response · consensus verdict"]
    end

    subgraph Code["Computed in code (overrides the model)"]
        MATH["mean score · weighted score<br/>std deviation · panel alignment<br/>alignment index · weighted approval"]
    end

    subgraph Call2["Call 2: deep analysis (max_tokens 14000)"]
        DEEP["key themes · archetype divergence<br/>strengths · strategic verdict"]
    end

    SO & HRB --> AGG --> MATH --> DEEP
    SO & HRB --> DEEP
    MATH --> REP[["Report"]]
    DEEP --> REP
```

`compactForSynthesis()` drops the verbatim section quotes (keeping the critiques), so both synthesis prompts fit inside the free tier's tokens-per-minute limit.

**Formulas (code)**

| Metric | Formula |
|---|---|
| `aggregate_score` | mean of persona scores |
| `weighted_score` | Σ(score × weight_pct) / Σ weight_pct |
| `score_std_deviation` | population standard deviation of scores |
| `panel_alignment` | `aligned` if σ < 1.0 · `moderate` if 1.0–1.8 · `split` if σ > 1.8 |
| `panel_alignment_index` | clamp(1 − σ / 5, 0, 1) |
| `weighted_approval_likelihood` | Σ(approval × weight_pct) / Σ weight_pct |

**Strategic verdict** (deep-analysis prompt, from `weighted_score`): 8+ *Strong submission* · 6.5–7.9 *Proceed with caution* · 5–6.4 *Revise before pitching* · below 5 *Significant rework needed*.

If the deep-analysis call fails to parse, a minimal fallback object is stored so the report still renders.

---

## 9. The defence room

The defence room is a five-exchange conversation with the named reviewers. It starts from what checkpoint B left contested.

```mermaid
flowchart TD
    O["Open /defence"] --> D{"Disputes where outcome<br/>≠ founder_correct?"}
    D -- yes --> FIRST["First disputed reviewer opens:<br/>'You disputed my objection, and the<br/>panel ruled that it still stands...'"]
    D -- no --> GEN["'The room is ready.<br/>State your opening defence.'"]
    FIRST & GEN --> MSG["Founder message"]
    MSG --> P["Prompt = document + original reviews<br/>+ disputed block + transcript + message"]
    P --> AI[["ai-action"]]
    AI --> RESP["2 to 3 named reviewers respond"]
    RESP --> SAVE["Save defence_transcript"]
    SAVE --> N{"Exchanges left?"}
    N -- yes --> MSG
    N -- no --> CARD["Generate share card → /card/:id"]
```

**Rules the panel follows**

1. Two or three of the most relevant reviewers speak, by name.
2. At least one reviewer pushes back on every message. The room never fully gives in.
3. A reviewer may change position **only** when given a specific, verifiable fact that isn't in the original document, and must say what changed their mind.
4. Under 250 words, formatted `[Name, Role]: ...`.

---

## 10. The `ai-action` model proxy

Every model call goes through one Edge Function. It speaks the OpenAI `chat/completions` API, so changing provider is a configuration change.

```mermaid
flowchart TD
    REQ["POST { prompt, json?, max_tokens? }"] --> V{"prompt present?<br/>LLM_API_KEY set?"}
    V -- no --> E4["400 / 500"]
    V -- yes --> CAP["max_tokens = clamp(requested, 256, 20000)<br/>default LLM_MAX_TOKENS or 6000"]
    CAP --> CALL["POST {LLM_BASE_URL}/chat/completions<br/>model, temperature 0.7, max_tokens<br/>response_format json_object if json"]
    CALL --> S{"status"}
    S -- 429 --> BO{"retries left?<br/>(3, 6, 12, 20, 25 s)"}
    BO -- yes --> W["wait Retry-After<br/>or backoff step"] --> CALL
    BO -- no --> R429["return 429"]
    S -- "400 with JSON mode" --> NOJSON["retry once without JSON mode"] --> S2{"status"}
    S2 -- ok --> TXT
    S2 -- error --> R502
    S -- 402 --> R402["return 402"]
    S -- "other error" --> R502["return 502 + details"]
    S -- 200 --> TXT{"content non-empty?"}
    TXT -- yes --> OK["200 { text, model }"]
    TXT -- no --> R502
    CALL -. "120 s timeout" .-> R504["504"]
```

**Why `max_tokens` is always set.** Cerebras counts a request's *maximum possible* output against the per-minute token quota. A request with no cap is refused however long you wait. Persona calls use 6,000 tokens; the two synthesis calls use 14,000.

**Configuration (Supabase secrets)**

| Secret | Default | Purpose |
|---|---|---|
| `LLM_API_KEY` | none (required) | Provider API key |
| `LLM_BASE_URL` | `https://api.cerebras.ai/v1` | Any OpenAI-compatible base URL |
| `LLM_MODEL` | `gpt-oss-120b` | Model name |
| `LLM_MAX_TOKENS` | `6000` | Default cap when the caller doesn't send one |

### `extract-pdf`

Takes the raw PDF bytes (`application/octet-stream`), extracts the text of every page with `pdfjs-dist` running in Deno, and returns `{ text, pageCount, isOcr: false, hasText }`. Scanned decks with no text layer come back with `hasText: false`; the founder can paste the text instead. (`tesseract.js` is listed in `package.json` but is not used in the current build.)

Both functions have `verify_jwt = false` in `supabase/config.toml`, because the app has no login and calls them with the publishable key, which is not a JWT.

---

## 11. Data model

One table holds everything about a run. JSON columns store the structured model output as it was received, after code-side corrections.

```mermaid
erDiagram
    SESSIONS {
        uuid session_id PK "gen_random_uuid()"
        text extracted_document_text
        text audience_category "seed_investors, ..."
        text harshness_level "Constructive | Direct | Brutal"
        jsonb simulation_outputs "SimulationOutput[]"
        jsonb all_roast_outputs "legacy per-reviewer view"
        jsonb human_review_json "checkpoint B decisions"
        numeric aggregate_score
        jsonb quantitative_analysis "incl. founder_review_response"
        jsonb archetype_scores
        text consensus_verdict
        jsonb consensus_objections
        text top_rewrite_target
        jsonb deep_analysis_json
        jsonb defence_transcript "DefenceMessage[]"
        text share_url
        jsonb rewrite_json "unused"
        timestamptz created_at
        timestamptz updated_at "trigger-maintained"
    }
```

**Write timeline**

```mermaid
flowchart LR
    A["Checkpoint A approved"] -->|insert| C1["text · panel · harshness"]
    B["Reviews done"] -->|update| C2["simulation_outputs<br/>all_roast_outputs"]
    C["Checkpoint B confirmed"] -->|update| C3["human_review_json"]
    D["Aggregate done"] -->|update| C4["aggregate_score · quantitative_analysis<br/>archetype_scores · consensus_*"]
    E["Deep analysis done"] -->|update| C5["deep_analysis_json"]
    F["Each defence exchange"] -->|update| C6["defence_transcript"]
    G["Share card"] -->|update| C7["share_url"]
```

**Migrations**

| File | Change |
|---|---|
| `00001_create_sessions_table.sql` | Table, `updated_at` trigger, RLS with anon select/insert/update policies |
| `00002_add_deep_analysis_json_to_sessions.sql` | `deep_analysis_json` |
| `00003_add_quantitative_sim_fields.sql` | `simulation_outputs`, `quantitative_analysis`, `archetype_scores` |
| `00004_grant_anon_sessions.sql` | Table grants for `anon` (newer projects don't auto-grant) |
| `00005_add_human_review.sql` | `human_review_json` |

---

## 12. Personas and panels

`src/lib/personas.ts` defines four panels. Each persona has a name, role, background, **evaluation lens**, **archetype** and **weight** (`weight_pct`). The weights feed the weighted score.

```mermaid
mindmap
  root((Panels))
    Seed Investors
      YC partner
      Operator turned angel
      Devil's advocate
      Technical co-investor
      Market-sizing specialist
      ...12 reviewers
    Series A Investors
    Enterprise Buyers
    Hiring Managers
```

To add a panel, add an `AudiencePanel` to `audiencePanels` with its personas and weights, plus portrait images under `public/personas/`. Nothing else needs to change: prompts are built from the persona fields.

---

## 13. Sample report mode

*View a sample report* loads `public/sample/airbnb-report.json`, a saved real run. It makes no model calls.

```mermaid
flowchart LR
    BTN["View sample report"] --> LOAD["loadSampleReport()"]
    LOAD --> JSON["fetch /sample/airbnb-report.json"]
    JSON --> STATE["isSample = true<br/>reviews + sampleSynthesis in state"]
    STATE --> CPB["Checkpoint B with<br/>pre-filled, locked decisions"]
    CPB --> FIN["finalizeReport() short-circuits<br/>to the saved synthesis"]
    FIN --> REP["Report · Analysis · Defence"]
```

This lets judges and visitors see the whole flow, including both checkpoints' output, without spending free-tier credits.

---

## 14. Deployment and configuration

```mermaid
flowchart TB
    subgraph Dev["Developer machine"]
        CODE["Repo"]
    end

    subgraph VercelP["Vercel"]
        BUILD["pnpm install → pnpm run build"]
        CDN["dist/ on CDN<br/>SPA rewrite /(.*) → /index.html"]
    end

    subgraph SupaP["Supabase"]
        MIG["supabase db push<br/>(migrations)"]
        FN["supabase functions deploy<br/>ai-action · extract-pdf"]
        SEC["supabase secrets set<br/>LLM_API_KEY, LLM_BASE_URL, LLM_MODEL"]
    end

    CODE -->|"vercel deploy"| BUILD --> CDN
    CODE --> MIG
    CODE --> FN
    CODE --> SEC
```

**Environment variables**

| Name | Where | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | Vercel / `.env.local` | No (public) |
| `VITE_SUPABASE_ANON_KEY` | Vercel / `.env.local` | No (publishable key) |
| `LLM_API_KEY` | Supabase secrets | **Yes**, never prefix with `VITE_` |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_MAX_TOKENS` | Supabase secrets | No |

Anything prefixed `VITE_` is compiled into the public JavaScript bundle, so secrets must never use that prefix.

**Run locally**

```bash
pnpm install
cp .env.example .env           # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npx vite --host 127.0.0.1
```

**Backend setup**

```bash
npx supabase link --project-ref <your-ref>
npx supabase db push
npx supabase secrets set LLM_API_KEY=<key>
npx supabase functions deploy ai-action
npx supabase functions deploy extract-pdf
```

---

## 15. Cost and rate-limit budget

| Step | Calls | `max_tokens` each |
|---|---|---|
| Persona reviews | 1 per reviewer (up to 12) | 6,000 |
| Aggregate synthesis | 1 | 14,000 |
| Deep analysis | 1 | 14,000 |
| Share card | 1 | 6,000 (default) |
| Defence room | 1 per exchange (up to 5) | 6,000 (default) |

A full 12-reviewer review is about **15 model calls, ~85k tokens and ~5 minutes**. On Cerebras' free tier (1M tokens a day) that is roughly a dozen full reviews a day.

Techniques used to stay inside per-minute limits:

- batches of 3 with a 1.5 s pause between batches;
- per-call token caps (section 10);
- client-side retries (2) on top of server-side 429 backoff (5 steps, up to ~66 s);
- compacted synthesis input (about 28% smaller).

---

## 16. Security and privacy

```mermaid
flowchart LR
    subgraph Public["Public (in the bundle)"]
        URL["Supabase URL"]
        PK["Publishable key"]
    end
    subgraph Private["Server-side only"]
        LK["LLM_API_KEY"]
    end
    PK -->|"RLS: anon select/insert/update<br/>no delete"| T[("sessions")]
    LK --> AIA[["ai-action"]]
```

- **Model key.** Stored only as a Supabase secret and used only inside `ai-action`.
- **No accounts.** The app is open to anyone, which is part of the accessibility goal.
- **Known limitation: sessions are not access-controlled.** RLS allows the `anon` role to select, insert and update any row, so anyone who has the publishable key (it is in the bundle) can read stored sessions. **Don't upload confidential decks to the public demo.** The planned fix is owner-scoped access: Supabase anonymous auth with an `owner_id` column and `auth.uid() = owner_id` policies, plus a separate read-only view for share cards.
- **Third-party processing.** Document text is sent to the model provider (Cerebras by default) for processing.
- **Open CORS.** Both Edge Functions return `Access-Control-Allow-Origin: *`, so anyone can call `ai-action` and spend the free-tier quota. A production deployment should restrict origins and add per-IP rate limiting.

---

## 17. Extending PitchJury

| Goal | Where to change |
|---|---|
| Different model or provider (Groq, OpenRouter, vLLM, Ollama) | Supabase secrets `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`. No code change. |
| New room / panel | `src/lib/personas.ts` and `public/personas/` |
| New reviewer output field | The persona prompt template and `SimulationOutput` type in `SessionContext.tsx`, then the report UI |
| New metric | Compute it in code in `finalizeReport()`; don't ask the model to do arithmetic |
| Another human checkpoint | Add a flag like `awaitingReview`, stop the pipeline there, and make the next prompt **require** a structured response to the human input |
| Run fully local | Point `LLM_BASE_URL` at an Ollama or vLLM server reachable from the Edge Function, or run Supabase locally with `supabase start` |

**Design rules learned while building this**

1. Never let the model do arithmetic that code can do.
2. Never put example values in a JSON template; use typed placeholders.
3. Passing human input into a prompt isn't enough. Require a structured response to it, with an unambiguous outcome.
4. Always cap output tokens on free tiers.
