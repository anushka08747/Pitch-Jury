import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// Provider-agnostic: any OpenAI-compatible chat/completions endpoint.
// Defaults target Cerebras' free tier running an open-weight model, per the
// hackathon's "Equal Access to AI" rule (open-weight / free tier only).
// Override with secrets: LLM_BASE_URL, LLM_MODEL, LLM_API_KEY, LLM_MAX_TOKENS.
const BASE_URL = (Deno.env.get("LLM_BASE_URL") || "https://api.cerebras.ai/v1").replace(/\/+$/, "");
const MODEL = Deno.env.get("LLM_MODEL") || "gpt-oss-120b";
// Always cap output: Cerebras counts a request's *maximum possible* output against its
// tokens-per-minute quota, so an uncapped request can be refused however long we wait.
// Callers may ask for a different cap per call (body.max_tokens), clamped below.
const DEFAULT_MAX_TOKENS = Number(Deno.env.get("LLM_MAX_TOKENS") || "0") || 6000;
const UPSTREAM_TIMEOUT_MS = 120_000;

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

async function callModel(
  prompt: string,
  apiKey: string,
  jsonMode: boolean,
  maxTokens: number,
  signal: AbortSignal,
): Promise<Response> {
  const payload: Record<string, unknown> = {
    model: MODEL,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.7,
  };
  payload.max_tokens = maxTokens;
  if (jsonMode) payload.response_format = { type: "json_object" };

  return fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
    signal,
  });
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  let body: { prompt?: string; systemPrompt?: string; userPrompt?: string; json?: boolean; max_tokens?: number };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid request body" }, 400);
  }

  const prompt = body.prompt || body.systemPrompt || body.userPrompt;
  if (!prompt) {
    return jsonResponse({ error: "Missing prompt" }, 400);
  }

  const apiKey = Deno.env.get("LLM_API_KEY");
  if (!apiKey) {
    return jsonResponse({ error: "Server configuration error: LLM_API_KEY not set" }, 500);
  }

  const requested = Number(body.max_tokens);
  const maxTokens = Number.isFinite(requested) && requested > 0
    ? Math.min(Math.max(Math.round(requested), 256), 20000)
    : DEFAULT_MAX_TOKENS;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    let upstream = await callModel(prompt, apiKey, body.json === true, maxTokens, controller.signal);

    // Free tiers rate-limit per minute (e.g. Cerebras: 5 req/min, 30k tokens/min).
    // Back off for up to ~66s in total so a per-minute window can reset,
    // honouring Retry-After when the provider sends it.
    const BACKOFF_S = [3, 6, 12, 20, 25];
    for (let attempt = 0; upstream.status === 429 && attempt < BACKOFF_S.length; attempt++) {
      const retryAfter = Number(upstream.headers.get("retry-after"));
      await upstream.text().catch(() => "");
      const waitMs = retryAfter > 0 && retryAfter <= 60 ? retryAfter * 1000 : BACKOFF_S[attempt] * 1000;
      await new Promise((r) => setTimeout(r, waitMs));
      upstream = await callModel(prompt, apiKey, body.json === true, maxTokens, controller.signal);
    }

    // Some providers reject a completion that fails their JSON-mode validation
    // (HTTP 400). Retry once without JSON mode; the client's cleanJson() then
    // extracts the object from free text.
    if (upstream.status === 400 && body.json === true) {
      await upstream.text().catch(() => "");
      upstream = await callModel(prompt, apiKey, false, maxTokens, controller.signal);
    }

    clearTimeout(timeoutId);

    if (upstream.status === 429 || upstream.status === 402) {
      const errText = await upstream.text();
      return jsonResponse({ error: `Rate limit or billing error: ${errText}`, status: upstream.status }, upstream.status);
    }

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      return jsonResponse({ error: `Upstream error: ${upstream.status}`, details: errText }, 502);
    }

    const data = await upstream.json();
    const text: string = data?.choices?.[0]?.message?.content ?? "";
    if (!text) {
      return jsonResponse({ error: "Empty completion from model" }, 502);
    }

    return jsonResponse({ text, model: MODEL });
  } catch (err) {
    clearTimeout(timeoutId);
    const msg = err instanceof Error ? err.message : String(err);
    if (controller.signal.aborted) {
      return jsonResponse({ error: "Request timed out after 120 seconds" }, 504);
    }
    return jsonResponse({ error: msg }, 500);
  }
});
