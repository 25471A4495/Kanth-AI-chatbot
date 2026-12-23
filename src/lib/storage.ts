import type { Conversation } from '../types/chat';

const STORAGE_KEY_CONVERSATIONS = 'kanth.conversations.v1';
const STORAGE_KEY_ACTIVE_ID = 'kanth.activeConversationId.v1';
const STORAGE_KEY_MODEL = 'kanth.selectedModel.v1';
const MAX_SAVED_CONVERSATIONS = 50;

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveConversationTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return 'New conversation';
  }
  if (cleaned.length <= 46) {
    return cleaned;
  }
  return `${cleaned.slice(0, 46).trimEnd()}…`;
}

export function loadConversations(): Conversation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CONVERSATIONS);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is Conversation => {
        return (
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          Array.isArray(item.messages) &&
          typeof item.createdAt === 'number' &&
          typeof item.updatedAt === 'number'
        );
      })
      .map((conv) => ({
        ...conv,
        messages: conv.messages
          .filter(
            (m) =>
              m &&
              typeof m.id === 'string' &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string'
          )
          .map((m) => ({
            id: m.id,
            role: m.role,
            text: m.text,
            createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
            model: typeof m.model === 'string' ? m.model : undefined,
            error: typeof m.error === 'string' ? m.error : undefined,
          })),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    const sanitized = conversations
      .filter((c) => c.messages.length > 0)
      .slice(0, MAX_SAVED_CONVERSATIONS)
      .map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          createdAt: m.createdAt,
          model: m.model,
          error: m.error,
        })),
      }));
    window.localStorage.setItem(
      STORAGE_KEY_CONVERSATIONS,
      JSON.stringify(sanitized)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadActiveConversationId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
  } catch {
    return null;
  }
}

export function saveActiveConversationId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(STORAGE_KEY_ACTIVE_ID, id);
    } else {
      window.localStorage.removeItem(STORAGE_KEY_ACTIVE_ID);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadSelectedModel(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY_MODEL);
  } catch {
    return null;
  }
}

export function saveSelectedModel(modelId: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_MODEL, modelId);
  } catch {
    // Ignore storage errors gracefully
  }
}
