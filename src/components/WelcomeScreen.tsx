import { ArrowUpRight } from 'lucide-react';
import { SUGGESTED_PROMPTS, type SuggestedPrompt } from '../types/chat';
import { KanthMark } from './KanthMark';

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: SuggestedPrompt) => void;
  disabled?: boolean;
}

export function WelcomeScreen({
  onSelectPrompt,
  disabled = false,
}: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
      <div className="kanth-enter">
        <div className="mb-6 inline-flex items-center gap-2.5 text-[13px] text-[#93A1BC]">
          <KanthMark size={24} />
          <span>KANTH</span>
          <span aria-hidden="true">·</span>
          <span>Your Thinking Partner</span>
        </div>

        <h1 className="max-w-xl font-display text-[clamp(2rem,4.5vw,3rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-[#EDF1FA] [text-wrap:balance]">
          Good ideas start with a question.
        </h1>

        <p className="mt-4 max-w-xl text-[15.5px] leading-[1.65] text-[#93A1BC]">
          Ask clearly, think deeply, and build understanding step by step. Your
          questions appear in{' '}
          <span className="font-medium text-[#FF6574]">red</span>, and Kanth
          responds in <span className="font-medium text-[#77A9FF]">blue</span>.
        </p>

        {/* Three suggested prompt cards */}
        <div className="mt-10 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {SUGGESTED_PROMPTS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectPrompt(item)}
              className="group flex flex-col justify-between rounded-2xl border border-[#243047] bg-[#1A2334] p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A18AFF]/60 hover:bg-[#1E283D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A18AFF] disabled:pointer-events-none disabled:opacity-50"
            >
              <div>
                <div className="mb-3 flex items-center justify-between text-[12px] text-[#7D8AA5]">
                  <span className="font-mono tabular-nums">
                    0{idx + 1}.
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 text-[#6C7A96] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#A18AFF]"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="font-display text-[17px] font-semibold leading-snug text-[#EDF1FA] group-hover:text-[#F5F7FC]">
                  {item.title}
                </h2>
                <p className="mt-2 text-[13.5px] leading-[1.55] text-[#93A1BC]">
                  {item.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
