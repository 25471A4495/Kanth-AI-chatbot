export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: number;
  model?: string;
  error?: string;
  isStreaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface ModelOption {
  id: string;
  label: string;
  description: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  model: string;
  configured: boolean;
  models: ModelOption[];
}

export interface SuggestedPrompt {
  id: string;
  title: string;
  description: string;
  prompt: string;
}

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    id: 'make-sense',
    title: 'Make it make sense.',
    description: 'Untangle a dense topic, text, or decision into clear, plain language.',
    prompt:
      "I have a complex topic or decision I want explained simply. Ask me what I'm trying to understand, then break it down clearly using an everyday analogy.",
  },
  {
    id: 'explore-idea',
    title: 'Explore an idea.',
    description: 'Test assumptions, surface blind spots, and find stronger directions.',
    prompt:
      'I want to explore a new idea together. Ask me two sharp questions about it first, then help me uncover promising angles and blind spots.',
  },
  {
    id: 'make-plan',
    title: 'Make a plan.',
    description: 'Turn an open-ended goal into a focused, step-by-step roadmap.',
    prompt:
      "Help me turn a goal into a realistic, step-by-step plan. Ask me what I'm working toward and my timeline so we can map out the first clear steps.",
  },
];

export const DEFAULT_MODELS: ModelOption[] = [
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
