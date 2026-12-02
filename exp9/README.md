# Exp 9 — CodeMentor AI (OpenAI / Gemini text generation)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

Paste code; get an explanation, a bug hunt, comments, tests, a translation or complexity analysis.

## Features
- `lib/ai.js`: Gemini (`generateContent`) or OpenAI (`chat/completions`) with native fetch; the key stays on the server
- If a Gemini model is busy or rate-limited, the next model answers and the busy one is skipped for a while
- Six modes with their own system prompts; the level (beginner / placement) changes the prompt
- Validation (5–6000 characters), 12 requests/min/IP, safe Markdown rendering, demo mode without a key

## Run
`npm install` · copy `.env.example` to `.env` and add `GEMINI_API_KEY` (optional) · `npm start` → http://localhost:4109
