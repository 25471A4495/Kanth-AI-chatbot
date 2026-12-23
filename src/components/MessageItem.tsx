import { useState } from 'react';
import { Check, Copy, RotateCcw, AlertCircle } from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { KanthMark } from './KanthMark';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageItemProps {
  message: ChatMessage;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
  onRetry?: () => void;
}

function formatTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function MessageItem({
  message,
  canRegenerate = false,
  onRegenerate,
  onRetry,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const timeLabel = formatTime(message.createdAt);

  const handleCopy = async () => {
    if (!message.text.trim()) return;
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  if (message.role === 'user') {
    return (
      <article
        className="kanth-enter flex flex-col items-end"
        aria-label="Your question"
      >
        <div className="mb-1.5 flex items-center gap-2 px-1 text-[12px]">
          {timeLabel && (
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className="font-mono text-[11.5px] text-[#7D8AA5] tabular-nums"
            >
              {timeLabel}
            </time>
          )}
          <span className="font-medium text-[#FF6574]">You</span>
        </div>

        <div className="group relative max-w-[88%] rounded-2xl border border-[#FF6574]/25 bg-[#1F1724] px-5 py-3.5 sm:max-w-[78%]">
          <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.65] text-[#FF6574]">
            {message.text}
          </p>
        </div>

        <div className="mt-1 px-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-[#7D8AA5] transition-colors hover:bg-[#1A2334] hover:text-[#FF6574] focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
            aria-label="Copy question"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-[#FF6574]" aria-hidden="true" />
                <span className="text-[#FF6574]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </article>
    );
  }

  // Assistant (Kanth) message — visually BLUE (#77A9FF)
  return (
    <article
      className="kanth-enter flex flex-col items-start"
      aria-label="Kanth answer"
    >
      <div className="mb-1.5 flex items-center gap-2 px-1 text-[12px]">
        <KanthMark size={18} />
        <span className="font-medium text-[#77A9FF]">Kanth</span>
        {timeLabel && (
          <>
            <span className="text-[#4F5D78]" aria-hidden="true">·</span>
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className="font-mono text-[11.5px] text-[#7D8AA5] tabular-nums"
            >
              {timeLabel}
            </time>
          </>
        )}
      </div>

      {message.error ? (
        <div
          role="alert"
          className="w-full max-w-[96%] rounded-2xl border border-[#FF6574]/35 bg-[#1D1623] px-5 py-4 sm:max-w-[90%]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6574]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-[#FF6574]">
                Response interrupted
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[#E2B9BF]">
                {message.error}
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#FF6574]/40 bg-[#2A1C2A] px-3 py-1.5 text-[12.5px] font-medium text-[#EDF1FA] transition-colors hover:bg-[#362235] focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Try again</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-[96%] rounded-2xl border border-[#77A9FF]/20 bg-[#141D30] px-5 py-4 sm:max-w-[90%]">
          {message.isStreaming && !message.text ? (
            <div
              className="flex items-center gap-3 py-1"
              aria-live="polite"
              aria-label="Kanth is generating a response"
            >
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="kanth-wave-bar h-3.5 w-1 rounded-full bg-[#77A9FF]" />
                <span className="kanth-wave-bar h-4 w-1 rounded-full bg-[#A18AFF]" />
                <span className="kanth-wave-bar h-3.5 w-1 rounded-full bg-[#77A9FF]" />
              </div>
              <span className="text-[13.5px] text-[#77A9FF]">Thinking...</span>
            </div>
          ) : (
            <div className="min-w-0">
              <MarkdownRenderer content={message.text} />
              {message.isStreaming && (
                <span
                  className="ml-1 inline-block h-4 w-1.5 rounded-sm bg-[#77A9FF]/80 align-middle animate-pulse"
                  aria-hidden="true"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* Answer action bar */}
      {!message.isStreaming && !message.error && message.text.trim() && (
        <div className="mt-1.5 flex items-center gap-1 px-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] text-[#7D8AA5] transition-colors hover:bg-[#1A2334] hover:text-[#77A9FF] focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
            aria-label="Copy Kanth answer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#77A9FF]" aria-hidden="true" />
                <span className="text-[#77A9FF]">Copied answer</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy answer</span>
              </>
            )}
          </button>

          {canRegenerate && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] text-[#7D8AA5] transition-colors hover:bg-[#1A2334] hover:text-[#EDF1FA] focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
              aria-label="Regenerate answer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Regenerate</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}
