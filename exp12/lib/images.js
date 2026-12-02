// Image generation providers: Pollinations (public, no key) · OpenAI Images (key) · local demo SVG.
import crypto from 'node:crypto';

export const STYLES = {
  neon: { label: 'Neon tech', suffix: 'neon cyberpunk lights, glowing circuit lines, dark background, high contrast' },
  minimal: { label: 'Minimal', suffix: 'minimal flat geometric shapes, lots of empty space, modern poster design' },
  retro: { label: 'Retro 80s', suffix: 'retro 80s synthwave, sunset grid, chrome, vibrant purple and orange' },
  watercolor: { label: 'Watercolour', suffix: 'watercolour painting, soft brush strokes, paper texture' },
  '3d': { label: '3D render', suffix: '3D render, soft studio lighting, high detail, clay style' },
  indian: { label: 'Indian art', suffix: 'vibrant Indian folk art poster style, bold colours, grain texture' },
};

export const ASPECTS = {
  poster: { label: 'Poster 3:4', w: 768, h: 1024 },
  square: { label: 'Instagram 1:1', w: 1024, h: 1024 },
  banner: { label: 'Banner 16:9', w: 1280, h: 720 },
};

const TIMEOUT = Number(process.env.IMAGE_TIMEOUT_MS || 90000);
export const OPENAI_IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-flare';

export function imageProviders() {
  return { pollinations: true, openai: Boolean(process.env.OPENAI_API_KEY), demo: true };
}

export function buildPrompt(prompt, style) {
  const s = STYLES[style]?.suffix;
  return s ? `${prompt.trim()}, ${s}` : prompt.trim();
}

async function fetchWithTimeout(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT);
  try { return await fetch(url, { ...opts, signal: ctrl.signal }); }
  finally { clearTimeout(t); }
}

class ImageError extends Error { constructor(m, status = 502) { super(m); this.status = status; } }

// ---- Pollinations ----
// Without POLLINATIONS_KEY: the public endpoint image.pollinations.ai (anonymous, rate-limited).
// With a key: the newer gateway gen.pollinations.ai.
async function pollinations(finalPrompt, { w, h }, seed) {
  const key = process.env.POLLINATIONS_KEY;
  const q = new URLSearchParams({ width: w, height: h, seed: String(seed), nologo: 'true' });
  const url = key
    ? `https://gen.pollinations.ai/image/${encodeURIComponent(finalPrompt)}?${q}`
    : `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?${q}`;
  let res;
  try {
    res = await fetchWithTimeout(url, key ? { headers: { Authorization: `Bearer ${key}` } } : {});
  } catch (e) {
    throw new ImageError(e.name === 'AbortError' ? 'Pollinations took too long — try again or use a smaller image' : 'Could not reach Pollinations (network error)', 504);
  }
  const type = res.headers.get('content-type') || '';
  // Free tier: "1 image every 45 seconds per IP" → HTTP 402 (FREE_LIMIT) or 429, with Retry-After.
  // The 402 also offers a paid crypto option — this app never pays; it just asks the user to wait.
  if (res.status === 402 || res.status === 429) {
    const body = await res.json().catch(() => ({}));
    const retryAfter = Number(res.headers.get('retry-after')) || Number(/after (\d+)s/i.exec(body?.error?.message || '')?.[1]) || 45;
    const err = new ImageError(`Free limit reached: Pollinations allows 1 new image every 45 seconds without a key. Try again in ${retryAfter} s (or add POLLINATIONS_KEY in .env).`, 429);
    err.retryAfter = retryAfter;
    throw err;
  }
  if (!res.ok || !type.startsWith('image/')) throw new ImageError(`Pollinations error (HTTP ${res.status})`);
  return { buf: Buffer.from(await res.arrayBuffer()), type };
}

// ---- OpenAI Images ----
async function openaiImage(finalPrompt, { w, h }) {
  const size = w === h ? '1024x1024' : w > h ? '1536x1024' : '1024x1536';
  let res;
  try {
    res = await fetchWithTimeout('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: OPENAI_IMAGE_MODEL, prompt: finalPrompt, size, n: 1 }),
    });
  } catch (e) {
    throw new ImageError(e.name === 'AbortError' ? 'OpenAI took too long to create the image' : 'Could not reach OpenAI (network error)', 504);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new ImageError('OpenAI rejected the API key — check .env');
  if (res.status === 429) throw new ImageError('OpenAI rate limit or quota reached', 429);
  if (!res.ok) throw new ImageError(`OpenAI error: ${data?.error?.message || res.status}`);
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) throw new ImageError('OpenAI returned no image');
  return { buf: Buffer.from(b64, 'base64'), type: 'image/png' };
}

// ---- Demo: abstract SVG art made from the prompt (works offline) ----
function demoSvg(finalPrompt, { w, h }, seed) {
  const rnd = (() => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const pal = [['#ff5b1f', '#1b1a18', '#f5b942'], ['#ff7a45', '#26241f', '#3ccf8e'], ['#f1ede4', '#ff5b1f', '#34312c'], ['#1b1a18', '#ff5b1f', '#a39e93']][seed % 4];
  let shapes = '';
  for (let i = 0; i < 14; i++) {
    const r = 40 + rnd() * Math.min(w, h) * 0.35;
    shapes += `<circle cx="${(rnd() * w).toFixed(0)}" cy="${(rnd() * h).toFixed(0)}" r="${r.toFixed(0)}" fill="${pal[i % 3]}" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`;
  }
  const text = finalPrompt.length > 60 ? finalPrompt.slice(0, 57) + '…' : finalPrompt;
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/>${shapes}
<rect x="0" y="${h - 110}" width="100%" height="110" fill="#1f2328" opacity=".78"/>
<text x="32" y="${h - 40}" font-family="Arial, sans-serif" font-size="20" fill="#ff7a45">Demo background · seed ${seed} · image API not reachable</text>
</svg>`;
  return { buf: Buffer.from(svg), type: 'image/svg+xml' };
}

export async function generateImage({ prompt, style, aspect, seed, provider }) {
  const size = ASPECTS[aspect];
  const finalPrompt = buildPrompt(prompt, style);
  const useSeed = Number.isInteger(seed) ? seed : crypto.randomInt(1, 999999);
  const started = Date.now();
  let out; let used = provider;

  if (provider === 'openai') {
    if (!process.env.OPENAI_API_KEY) throw new ImageError('OpenAI is not configured (add OPENAI_API_KEY to .env)', 400);
    out = await openaiImage(finalPrompt, size);
  } else if (provider === 'demo') {
    out = demoSvg(finalPrompt, size, useSeed);
  } else {
    used = 'pollinations';
    try {
      out = await pollinations(finalPrompt, size, useSeed);
    } catch (err) {
      // user chose Pollinations, or it is only a rate limit → show the real error (no silent demo)
      if (provider === 'pollinations' || err.status === 429) throw err;
      console.warn('[image] Pollinations failed, using demo:', err.message);
      out = demoSvg(finalPrompt, size, useSeed);
      used = 'demo';
    }
  }
  return { ...out, provider: used, seed: useSeed, finalPrompt, width: size.w, height: size.h, ms: Date.now() - started };
}
