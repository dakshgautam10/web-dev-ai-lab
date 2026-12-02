# Exp 10 — Brew & Byte (AI chatbot for a business website)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

A FICTIONAL student café website with an AI chat assistant called Byte.

## Features
- System prompt: answer only from the café facts (menu, prices, timings, Wi-Fi, delivery, offers); never invent
- Per-session memory (last 12 messages, 30-minute idle timeout) so follow-ups like "and tea?" work
- Rate limit 20 messages/min; demo mode answers by keywords from the same facts
- Floating chat widget: typing indicator, suggestion chips, reset, sessionStorage, full screen on phones

## Run
`npm install` · `.env` with `GEMINI_API_KEY` (optional) · `npm start` → http://localhost:4110
