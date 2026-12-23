# KANTH — Your Thinking Partner.

KANTH is a dark-themed AI conversation workspace powered by the official **Google Gemini API** through a secure Express backend. Every user question is styled in **red (`#FF6574`)** and every Kanth answer is styled in **blue (`#77A9FF`)** over a deep midnight navy canvas (`#101522`).

## Key Features

- **Distinctive visual identity**: Deep midnight navy (`#101522`) canvas, almost-black navy sidebar (`#0D121E`), dark slate cards (`#1A2334`), soft violet accents (`#A18AFF`), red user questions, and blue AI answers.
- **Secure Gemini backend**: All Gemini API calls run server-side via `@google/genai` (`ai.interactions.create`) on `POST /api/chat`. The API key is never exposed to the browser.
- **Live streaming responses**: Incremental Server-Sent Events (SSE) streaming with a harmonic thinking indicator and instant cancellation (`Stop` button).
- **Conversation history**: Multiple conversations persisted locally in `localStorage`, grouped by recency with search, individual delete, clear chat, and clear all history.
- **Suggested prompts**: Three starter cards — *Make it make sense.*, *Explore an idea.*, and *Make a plan.*
- **Rich, safe Markdown rendering**: Headings, lists, tables, blockquotes, links (validated to `http:`/`https:`), and copyable code blocks rendered as React elements without raw HTML injection.
- **Accessible composer**: Auto-resizing input, `Enter` to send, `Shift + Enter` for a new line, configurable model switcher, copy question/answer, and regenerate/retry controls.

## Environment Variables

Copy `.env.example` to `.env` and configure:

```env
GEMINI_API_KEY="your-gemini-api-key"
GEMINI_MODEL="gemini-helium"
PORT="3000"
APP_URL="http://localhost:3000"
```

## API Endpoints

- `GET /api/health` — Returns service health, active default model, available models, and whether `GEMINI_API_KEY` is configured (never exposes the key).
- `POST /api/chat` — Validates message, history, and model selection, applies rate limiting and payload size limits, and streams (or returns JSON when `stream: false`) Gemini responses using Kanth's system instructions.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

To build and run in production:

```bash
npm run build
npm start
```
