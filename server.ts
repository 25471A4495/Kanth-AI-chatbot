import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const SYSTEM_INSTRUCTION =
  "You are Kanth, an intelligent AI assistant. Your goal is to understand the user's actual question and provide the most appropriate answer. Give clear, accurate, useful and well-structured responses. Avoid unnecessary information. Explain complex concepts simply. If you are uncertain, acknowledge it instead of inventing facts. Maintain conversation context and communicate naturally.";

interface ModelOption {
  id: string;
  label: string;
  description: string;
}

const DEFAULT_ENV_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

const BASE_MODELS: ModelOption[] = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Balanced reasoning and speed',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Flash Lite',
    description: 'Fast everyday responses',
  },
];

const AVAILABLE_MODELS: ModelOption[] = BASE_MODELS.some(
  (m) => m.id === DEFAULT_ENV_MODEL
)
  ? BASE_MODELS
  : [
      {
        id: DEFAULT_ENV_MODEL,
        label: DEFAULT_ENV_MODEL,
        description: 'Configured model',
      },
      ...BASE_MODELS,
    ];

const ALLOWED_MODEL_IDS = new Set(AVAILABLE_MODELS.map((m) => m.id));

const MAX_MESSAGE_LENGTH = 8000;
const MAX_HISTORY_ITEMS = 40;
const MAX_HISTORY_ITEM_LENGTH = 12000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

const rateLimitStore = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (rateLimitStore.get(clientKey) ?? []).filter(
    (ts) => ts > windowStart
  );
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(clientKey, recent);
    return true;
  }
  recent.push(now);
  rateLimitStore.set(clientKey, recent);

  // Prevent unbounded growth
  if (rateLimitStore.size > 1000) {
    for (const [key, timestamps] of rateLimitStore.entries()) {
      const valid = timestamps.filter((ts) => ts > windowStart);
      if (valid.length === 0) {
        rateLimitStore.delete(key);
      } else {
        rateLimitStore.set(key, valid);
      }
    }
  }
  return false;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function normalizeHistory(raw: unknown): {
  history: HistoryTurn[];
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return { history: [] };
  }
  if (!Array.isArray(raw)) {
    return { history: [], error: 'Conversation history must be an array.' };
  }
  const sliced = raw.slice(-MAX_HISTORY_ITEMS);
  const cleaned: HistoryTurn[] = [];
  for (const item of sliced) {
    if (!item || typeof item !== 'object') {
      return { history: [], error: 'Invalid message in conversation history.' };
    }
    const candidate = item as Record<string, unknown>;
    const role = candidate.role;
    const text = candidate.text;
    if (role !== 'user' && role !== 'assistant') {
      return {
        history: [],
        error: 'Each history entry must have role "user" or "assistant".',
      };
    }
    if (typeof text !== 'string') {
      return {
        history: [],
        error: 'Each history entry must contain text.',
      };
    }
    const trimmed = text.trim();
    if (!trimmed) {
      continue;
    }
    cleaned.push({
      role,
      text: trimmed.slice(0, MAX_HISTORY_ITEM_LENGTH),
    });
  }
  return { history: cleaned };
}

function buildInteractionInput(history: HistoryTurn[], message: string) {
  if (history.length === 0) {
    return message;
  }
  const turns = history.map((turn) =>
    turn.role === 'user'
      ? {
          type: 'user_input' as const,
          content: [{ type: 'text' as const, text: turn.text }],
        }
      : {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: turn.text }],
        }
  );
  turns.push({
    type: 'user_input' as const,
    content: [{ type: 'text' as const, text: message }],
  });
  return turns;
}

function classifyGeminiError(err: unknown): {
  status: number;
  message: string;
  code: string;
} {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const statusHint =
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number'
      ? (err as { status: number }).status
      : undefined;

  const lower = rawMessage.toLowerCase();

  if (
    statusHint === 401 ||
    statusHint === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message:
        'The Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (
    statusHint === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'Kanth is temporarily rate-limited by the Gemini API. Please wait a moment and try again.',
    };
  }

  if (statusHint === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'The selected Gemini model is currently unavailable. Try switching models or updating GEMINI_MODEL.',
    };
  }

  if (
    statusHint === 504 ||
    lower.includes('timeout') ||
    lower.includes('aborted') ||
    lower.includes('econnreset')
  ) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message:
        'The request to Gemini timed out before finishing. Please try again.',
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('network')
  ) {
    return {
      status: 502,
      code: 'NETWORK_ERROR',
      message:
        'Unable to reach the Gemini service right now. Check your connection and try again.',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message:
      'Kanth could not generate a response right now. Please try again in a moment.',
  };
}

function writeSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (without X-Frame-Options so iframe preview works)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  // Handle oversized or malformed JSON gracefully
  app.use(
    (err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (
        err &&
        typeof err === 'object' &&
        'type' in err &&
        (err as { type: unknown }).type === 'entity.too.large'
      ) {
        res.status(413).json({
          error: 'Request payload is too large. Keep messages concise and try again.',
          code: 'PAYLOAD_TOO_LARGE',
        });
        return;
      }
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({
          error: 'Invalid JSON request body.',
          code: 'INVALID_JSON',
        });
        return;
      }
      next(err);
    }
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      service: 'KANTH',
      model: DEFAULT_ENV_MODEL,
      configured,
      models: AVAILABLE_MODELS,
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        error: 'Too many messages sent in a short time. Please wait a moment before sending again.',
        code: 'CLIENT_RATE_LIMIT',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawMessage = body?.message;
    const rawModel = body?.model;
    const wantsStream = body?.stream !== false;

    if (typeof rawMessage !== 'string') {
      res.status(400).json({
        error: 'Please enter a valid text message.',
        code: 'INVALID_MESSAGE',
      });
      return;
    }

    const message = rawMessage.trim();
    if (!message) {
      res.status(400).json({
        error: 'Message cannot be empty.',
        code: 'EMPTY_MESSAGE',
      });
      return;
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.`,
        code: 'MESSAGE_TOO_LONG',
      });
      return;
    }

    const { history, error: historyError } = normalizeHistory(body?.history);
    if (historyError) {
      res.status(400).json({
        error: historyError,
        code: 'INVALID_HISTORY',
      });
      return;
    }

    const selectedModel =
      typeof rawModel === 'string' && rawModel.trim()
        ? rawModel.trim()
        : DEFAULT_ENV_MODEL;

    if (!ALLOWED_MODEL_IDS.has(selectedModel)) {
      res.status(400).json({
        error: 'Selected model is not supported.',
        code: 'INVALID_MODEL',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to start chatting with Kanth.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const interactionInput = buildInteractionInput(history, message);

    if (!wantsStream) {
      try {
        const interaction = await ai.interactions.create({
          model: selectedModel,
          input: interactionInput,
          system_instruction: SYSTEM_INSTRUCTION,
          store: false,
        });
        const reply = interaction.output_text?.trim() || '';
        if (!reply) {
          res.status(502).json({
            error: 'Kanth returned an empty response. Please try rephrasing your question.',
            code: 'EMPTY_RESPONSE',
          });
          return;
        }
        res.json({
          reply,
          model: selectedModel,
        });
      } catch (err) {
        console.error('[KANTH /api/chat]', err);
        const mapped = classifyGeminiError(err);
        res.status(mapped.status).json({
          error: mapped.message,
          code: mapped.code,
        });
      }
      return;
    }

    // Streaming SSE response
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    try {
      const stream = await ai.interactions.create({
        model: selectedModel,
        input: interactionInput,
        system_instruction: SYSTEM_INSTRUCTION,
        stream: true,
        store: false,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      writeSseEvent(res, 'start', { model: selectedModel });

      let accumulated = '';
      for await (const event of stream) {
        if (clientClosed) {
          break;
        }
        if (
          event.event_type === 'step.delta' &&
          event.delta &&
          event.delta.type === 'text' &&
          typeof event.delta.text === 'string' &&
          event.delta.text.length > 0
        ) {
          accumulated += event.delta.text;
          writeSseEvent(res, 'delta', { text: event.delta.text });
        }
      }

      if (!clientClosed) {
        if (!accumulated.trim()) {
          writeSseEvent(res, 'error', {
            error:
              'Kanth returned an empty response. Please try rephrasing your question.',
            code: 'EMPTY_RESPONSE',
          });
        } else {
          writeSseEvent(res, 'done', { model: selectedModel });
        }
        res.end();
      }
    } catch (err) {
      console.error('[KANTH /api/chat stream]', err);
      const mapped = classifyGeminiError(err);
      if (!res.headersSent) {
        res.status(mapped.status).json({
          error: mapped.message,
          code: mapped.code,
        });
      } else if (!clientClosed && !res.writableEnded) {
        writeSseEvent(res, 'error', {
          error: mapped.message,
          code: mapped.code,
        });
        res.end();
      }
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KANTH server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KANTH server:', err);
  process.exit(1);
});
