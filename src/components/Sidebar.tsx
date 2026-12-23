import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  X,
  MessageSquare,
} from 'lucide-react';
import type { Conversation } from '../types/chat';
import { KanthMark } from './KanthMark';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onClearAllConversations: () => void;
}

interface GroupedConversations {
  label: string;
  items: Conversation[];
}

function groupByRecency(conversations: Conversation[]): GroupedConversations[] {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const sevenDaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const today: Conversation[] = [];
  const week: Conversation[] = [];
  const earlier: Conversation[] = [];

  for (const conv of conversations) {
    if (conv.updatedAt >= startOfToday) {
      today.push(conv);
    } else if (conv.updatedAt >= sevenDaysAgo) {
      week.push(conv);
    } else {
      earlier.push(conv);
    }
  }

  const groups: GroupedConversations[] = [];
  if (today.length > 0) groups.push({ label: 'Today', items: today });
  if (week.length > 0) groups.push({ label: 'Previous 7 days', items: week });
  if (earlier.length > 0) groups.push({ label: 'Earlier', items: earlier });
  return groups;
}

export function Sidebar({
  conversations,
  activeConversationId,
  isMobileOpen,
  onCloseMobile,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onClearAllConversations,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = query
      ? conversations.filter((conv) => {
          if (conv.title.toLowerCase().includes(query)) {
            return true;
          }
          return conv.messages.some((m) =>
            m.text.toLowerCase().includes(query)
          );
        })
      : conversations;
    return groupByRecency(filtered);
  }, [conversations, searchQuery]);

  const handleConfirmClearAll = () => {
    onClearAllConversations();
    setConfirmClearAll(false);
    setSearchQuery('');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D121E] text-[#EDF1FA] border-r border-[#1C2538]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className="group flex items-center gap-3 text-left rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A18AFF]"
          aria-label="KANTH — Start a new conversation"
        >
          <KanthMark
            size={32}
            className="shrink-0 transition-transform duration-150 group-hover:scale-[1.03]"
          />
          <div className="min-w-0">
            <div className="font-display text-[17px] font-bold tracking-[0.06em] text-[#EDF1FA] leading-tight">
              KANTH
            </div>
            <div className="text-[12px] text-[#8F9BB3] leading-snug">
              Your Thinking Partner.
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#8F9BB3] transition-colors hover:bg-[#172033] hover:text-[#EDF1FA] lg:hidden focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Primary New Conversation action */}
      <div className="px-4 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#283550] bg-[#161E30] px-4 py-2.5 text-[13.5px] font-medium text-[#EDF1FA] transition-colors duration-150 hover:border-[#A18AFF]/55 hover:bg-[#1D2840] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A18AFF] whitespace-nowrap"
        >
          <Plus className="h-4 w-4 text-[#A18AFF] shrink-0" aria-hidden="true" />
          <span>New conversation</span>
        </button>
      </div>

      {/* Search filter when history exists */}
      {conversations.length > 0 && (
        <div className="px-4 pb-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6C7A96]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversation history"
              className="w-full rounded-lg border border-[#1E283D] bg-[#111726] py-2 pl-9 pr-3 text-[13px] text-[#EDF1FA] placeholder-[#6C7A96] transition-colors focus:border-[#A18AFF]/55 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Conversation list */}
      <nav
        aria-label="Conversation history"
        className="kanth-scroll flex-1 overflow-y-auto px-3 py-2"
      >
        {filteredGroups.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <p className="text-[13px] text-[#7D8AA5]">
              {conversations.length === 0
                ? 'Your conversations will appear here.'
                : 'No matching conversations.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredGroups.map((group) => (
              <div key={group.label}>
                <h2 className="px-2.5 pb-1.5 text-[11.5px] font-medium text-[#6C7A96]">
                  {group.label}
                </h2>
                <ul className="space-y-0.5">
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    return (
                      <li key={conv.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onCloseMobile();
                          }}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 pr-9 text-left text-[13.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#A18AFF] ${
                            isActive
                              ? 'bg-[#1A2334] text-[#EDF1FA] font-medium'
                              : 'text-[#A6B2C9] hover:bg-[#141B2B] hover:text-[#EDF1FA]'
                          }`}
                          aria-current={isActive ? 'true' : undefined}
                        >
                          <MessageSquare
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-[#A18AFF]' : 'text-[#5C6A85]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{conv.title}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteConversation(conv.id);
                          }}
                          aria-label={`Delete conversation ${conv.title}`}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6C7A96] opacity-0 transition-all hover:bg-[#2A1D2B] hover:text-[#FF6574] focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#A18AFF] group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </nav>

      {/* Bottom utility footer */}
      <div className="border-t border-[#1C2538] px-4 py-3.5 space-y-2.5">
        {conversations.length > 0 && (
          <div>
            {confirmClearAll ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FF6574]/25 bg-[#1F1724] px-3 py-2 text-[12px]">
                <span className="text-[#FF6574]">Clear all chats?</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleConfirmClearAll}
                    className="rounded-md bg-[#FF6574] px-2 py-1 font-medium text-[#0D121E] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#FF6574]"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-md px-2 py-1 text-[#9AA8C2] transition-colors hover:bg-[#262033] hover:text-[#EDF1FA] focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-[#8F9BB3] transition-colors hover:bg-[#191D2E] hover:text-[#FF6574] focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Clear all history</span>
              </button>
            )}
          </div>
        )}

        <p className="px-2 text-[11.5px] text-[#6C7A96] leading-relaxed">
          <span className="text-[#FF6574]">Questions</span> in red
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="text-[#77A9FF]">Answers</span> in blue
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden h-full w-[268px] shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Conversation menu"
        >
          <div
            className="fixed inset-0 bg-[#050811]/75 backdrop-blur-[2px] transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[82vw]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
