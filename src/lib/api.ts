import type { HealthResponse } from '../types/chat';

export interface HistoryPayloadItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface StreamChatParams {
  message: string;
  history: HistoryPayloadItem[];
  model: string;
  signal: AbortSignal;
  onStart?: (model: string) => void;
  onDelta: (chunk: string) => void;
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const response = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function streamChat({
  message,
  history,
  model,
  signal,
  onStart,
  onDelta,
}: StreamChatParams): Promise<{ model: string }> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    },
    body: JSON.stringify({
      message,
      history,
      model,
      stream: true,
    }),
    signal,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let errorMessage = 'Unable to reach Kanth right now. Please try again.';
    if (contentType.includes('application/json')) {
      try {
        const data = (await response.json()) as { error?: string };
        if (typeof data.error === 'string' && data.error.trim()) {
          errorMessage = data.error;
        }
      } catch {
        // Keep fallback error message
      }
    }
    throw new Error(errorMessage);
  }

  // Fallback if proxy/server returned JSON instead of SSE
  if (contentType.includes('application/json')) {
    const data = (await response.json()) as {
      reply?: string;
      model?: string;
      error?: string;
    };
    if (data.error) {
      throw new Error(data.error);
    }
    if (typeof data.reply === 'string' && data.reply.trim()) {
      onStart?.(data.model || model);
      onDelta(data.reply);
      return { model: data.model || model };
    }
    throw new Error('Kanth returned an empty response. Please try again.');
  }

  if (!response.body) {
    throw new Error('Streaming response body was unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let resolvedModel = model;
  let receivedText = false;

  const processEventBlock = (rawBlock: string): void => {
    const lines = rawBlock.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) {
      return;
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'start') {
      if (typeof payload.model === 'string') {
        resolvedModel = payload.model;
      }
      onStart?.(resolvedModel);
    } else if (eventName === 'delta') {
      if (typeof payload.text === 'string' && payload.text.length > 0) {
        receivedText = true;
        onDelta(payload.text);
      }
    } else if (eventName === 'done') {
      if (typeof payload.model === 'string') {
        resolvedModel = payload.model;
      }
    } else if (eventName === 'error') {
      const messageText =
        typeof payload.error === 'string' && payload.error.trim()
          ? payload.error
          : 'Kanth encountered an error while answering.';
      throw new Error(messageText);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary).trim();
      buffer = buffer.slice(boundary + 2);
      if (block) {
        processEventBlock(block);
      }
      boundary = buffer.indexOf('\n\n');
    }
  }

  const trailing = buffer.trim();
  if (trailing) {
    processEventBlock(trailing);
  }

  if (!receivedText) {
    throw new Error(
      'Kanth returned an empty response. Please try rephrasing your question.'
    );
  }

  return { model: resolvedModel };
}
