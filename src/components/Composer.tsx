import {
  useEffect,
  useRef,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ArrowUp, Square, ChevronDown } from 'lucide-react';
import type { ModelOption } from '../types/chat';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isGenerating: boolean;
  models: ModelOption[];
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  autoFocusTrigger?: number;
}

const MAX_TEXTAREA_HEIGHT = 200;

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isGenerating,
  models,
  selectedModel,
  onSelectModel,
  autoFocusTrigger = 0,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden';
  }, [value]);

  useEffect(() => {
    if (autoFocusTrigger > 0) {
      textareaRef.current?.focus();
    }
  }, [autoFocusTrigger]);

  const canSend = value.trim().length > 0 && !isGenerating;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isGenerating) {
      onStop();
      return;
    }
    if (canSend) {
      onSend();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  return (
    <div className="shrink-0 bg-[#101522] px-4 pt-2 pb-3 sm:px-6 sm:pb-4">
      <div className="mx-auto w-full max-w-3xl">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#26334D] bg-[#1A2334] transition-colors duration-150 focus-within:border-[#A18AFF]/75 focus-within:ring-2 focus-within:ring-[#A18AFF]/15"
        >
          <label htmlFor="kanth-message-input" className="sr-only">
            Ask Kanth a question
          </label>
          <textarea
            id="kanth-message-input"
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask Kanth anything..."
            maxLength={8000}
            className="kanth-scroll block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-[1.55] text-[#EDF1FA] placeholder-[#7B88A3] focus:outline-none"
          />

          <div className="flex items-center justify-between gap-3 px-3 pb-2.5 pt-1">
            {/* Quiet configurable model selector */}
            <div className="relative inline-flex items-center">
              <label htmlFor="kanth-model-select" className="sr-only">
                Gemini model
              </label>
              <select
                id="kanth-model-select"
                value={selectedModel}
                onChange={(e) => onSelectModel(e.target.value)}
                disabled={isGenerating}
                className="appearance-none rounded-lg bg-transparent py-1.5 pl-2 pr-6 text-[12.5px] font-medium text-[#93A1BC] transition-colors hover:bg-[#222E44] hover:text-[#EDF1FA] focus-visible:outline-2 focus-visible:outline-[#A18AFF] disabled:opacity-60 cursor-pointer"
              >
                {models.map((m) => (
                  <option
                    key={m.id}
                    value={m.id}
                    className="bg-[#161E30] text-[#EDF1FA]"
                  >
                    {m.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[#7D8AA5]"
                aria-hidden="true"
              />
            </div>

            {/* Primary Send / Stop control */}
            <div className="flex items-center gap-2">
              {value.length > 6500 && (
                <span className="font-mono text-[11.5px] text-[#93A1BC] tabular-nums">
                  {value.length.toLocaleString()}/8,000
                </span>
              )}

              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Stop generating response"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#A18AFF]/50 bg-[#232042] px-3.5 text-[13px] font-medium text-[#EDF1FA] transition-colors hover:bg-[#2D2954] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A18AFF]"
                >
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send message"
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A18AFF] ${
                    canSend
                      ? 'bg-[#A18AFF] text-[#0D121E] hover:bg-[#B29FFF]'
                      : 'bg-[#25314A] text-[#6C7A96] cursor-not-allowed'
                  }`}
                >
                  <ArrowUp className="h-4.5 w-4.5 stroke-[2.25]" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>

        <p className="mt-2 hidden text-center text-[11.5px] text-[#6C7A96] sm:block">
          Enter to send <span className="mx-1.5" aria-hidden="true">·</span> Shift + Enter for a new line
        </p>
      </div>
    </div>
  );
}
