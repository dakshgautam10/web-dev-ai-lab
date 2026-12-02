// Shared AI provider layer — OpenAI, Google Gemini, or a local demo fallback.
// Uses Node's built-in fetch (no SDKs). API keys are read on the server only.
//
// Provider choice: explicit request → AI_PROVIDER env → whichever key exists → demo.

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const GEMINI_URL = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 25000); // per model attempt

export const MODELS = {
  openai: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
  gemini: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  demo: 'local-demo',
};

// If the main Gemini model is overloaded (503 "high demand") or missing (404), try these in order.
// The "-latest" names are Google's aliases that always point to a current Flash model.
const GEMINI_FALLBACKS = (process.env.GEMINI_FALLBACK_MODELS || 'gemini-flash-latest,gemini-3.8-flash-lite,gemini-flash-lite-latest')
  .split(',').map((m) => m.trim()).filter(Boolean);
export const GEMINI_CHAIN = [...new Set([MODELS.gemini, ...GEMINI_FALLBACKS])];

// Remember models that were busy / rate-limited / slow and skip them for a while, so a request
// does not waste time and free-tier quota on a model that just failed.
const cooling = new Map(); // model -> time (ms) until it is tried again
export function geminiOrder() {
  const now = Date.now();
  const ready = GEMINI_CHAIN.filter((m) => !(cooling.get(m) > now));
  return ready.length ? ready : [...GEMINI_CHAIN]; // all cooling → try them all anyway
}
export function coolDown(model, err) {
  cooling.set(model, Date.now() + (err.status === 429 ? 60_000 : 10 * 60_000));
}

export function availableProviders() {
  return {
    openai: Boolean(process.env.OPENAI_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    demo: true,
  };
}

export function pickProvider(requested) {
  const has = availableProviders();
  if (requested && requested !== 'auto') {
    if (!has[requested]) {
      const err = new Error(`${requested} is not configured on the server (add its API key to .env)`);
      err.status = 400;
      throw err;
    }
    return requested;
  }
  const envChoice = process.env.AI_PROVIDER;
  if (envChoice && has[envChoice]) return envChoice;
  if (has.gemini) return 'gemini';
  if (has.openai) return 'openai';
  return 'demo';
}

class ProviderError extends Error {
  constructor(message, status = 502, retryable = false) { super(message); this.status = status; this.retryable = retryable; }
}

async function postJson(url, headers, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status}`;
      // Gemini answers 400 "API key not valid" for a wrong key; OpenAI answers 401
      if (res.status === 401 || res.status === 403 || /api key/i.test(msg)) throw new ProviderError('The AI provider rejected the API key — check it in .env', 502);
      if (res.status === 429) throw new ProviderError('The AI provider rate limit or quota was reached — wait a minute and try again', 429, true);
      if (res.status === 404) throw new ProviderError(`Model not found — check the model name in .env (${msg})`, 502, true);
      // 500 / 503 "model is overloaded / high demand" — temporary, another model may answer
      if (res.status >= 500 || /high demand|overloaded|unavailable/i.test(msg)) {
        throw new ProviderError('The AI model is busy right now (high demand) — please try again in a minute', 503, true);
      }
      throw new ProviderError(`AI provider error: ${msg}`, 502);
    }
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new ProviderError('The AI provider took too long to answer', 504, true);
    if (e instanceof ProviderError) throw e;
    throw new ProviderError('Could not reach the AI provider (network error)', 502);
  } finally {
    clearTimeout(timer);
  }
}

// messages: [{ role: 'user' | 'assistant', content }]
export async function generate({ provider, system, messages, maxTokens = 800, demo }) {
  const started = Date.now();
  let text;
  let model = MODELS[provider];
  if (provider === 'openai') {
    const data = await postJson(OPENAI_URL, { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, {
      model: MODELS.openai,
      messages: [{ role: 'system', content: system }, ...messages],
      // newer models count internal reasoning in this budget, so leave headroom
      max_completion_tokens: Math.max(2048, maxTokens * 3),
    });
    text = data.choices?.[0]?.message?.content;
  } else if (provider === 'gemini') {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: Math.max(2048, maxTokens * 3) },
    };
    let data; let lastErr;
    for (const m of geminiOrder()) {
      try { data = await postJson(GEMINI_URL(m), { 'x-goog-api-key': process.env.GEMINI_API_KEY }, body); model = m; break; }
      catch (e) { lastErr = e; if (!e.retryable) throw e; coolDown(m, e); console.warn(`[ai] ${m}: ${e.message} → trying next model`); }
    }
    if (!data) throw lastErr;
    if (data.promptFeedback?.blockReason) throw new ProviderError('The request was blocked by the provider safety filter', 400);
    text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
  } else {
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 400)); // feels like a real call
    text = demo();
  }
  if (!text || !text.trim()) throw new ProviderError('The AI returned an empty answer — try again or shorten the request', 502);
  return { text: text.trim(), provider, model, demo: provider === 'demo', ms: Date.now() - started };
}
