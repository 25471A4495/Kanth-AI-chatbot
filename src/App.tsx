import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus, Trash2 } from 'lucide-react';
import {
  DEFAULT_MODELS,
  type ChatMessage,
  type Conversation,
  type ModelOption,
  type SuggestedPrompt,
} from './types/chat';
import {
  createId,
  deriveConversationTitle,
  loadActiveConversationId,
  loadConversations,
  loadSelectedModel,
  saveActiveConversationId,
  saveConversations,
  saveSelectedModel,
} from './lib/storage';
import { fetchHealth, streamChat, type HistoryPayloadItem } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { MessageItem } from './components/MessageItem';
import { Composer } from './components/Composer';
import { KanthMark } from './components/KanthMark';

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(() => {
    const savedId = loadActiveConversationId();
    const loaded = loadConversations();
    if (savedId && loaded.some((c) => c.id === savedId)) {
      return savedId;
    }
    return null;
  });

  const [models, setModels] = useState<ModelOption[]>(DEFAULT_MODELS);
  const [selectedModel, setSelectedModel] = useState<string>(
    () => loadSelectedModel() || DEFAULT_MODELS[0].id
  );
  const [inputValue, setInputValue] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [confirmClearCurrent, setConfirmClearCurrent] = useState(false);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // Sync persisted conversations and selection to localStorage
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveActiveConversationId(activeConversationId);
    setConfirmClearCurrent(false);
  }, [activeConversationId]);

  useEffect(() => {
    saveSelectedModel(selectedModel);
  }, [selectedModel]);

  // Fetch backend health & configured models on initial load
  useEffect(() => {
    let cancelled = false;
    fetchHealth().then((health) => {
      if (cancelled || !health) return;
      if (Array.isArray(health.models) && health.models.length > 0) {
        setModels(health.models);
        setSelectedModel((prev) =>
          health.models.some((m) => m.id === prev) ? prev : health.model
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Abort any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 120;
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  // Auto-scroll when new content arrives and user hasn't scrolled up
  useEffect(() => {
    if (activeConversation && isNearBottomRef.current) {
      scrollToBottom(isGenerating ? 'auto' : 'smooth');
    }
  }, [activeConversation, isGenerating, scrollToBottom]);

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);

    setConversations((prev) =>
      prev.map((conv) => ({
        ...conv,
        messages: conv.messages.map((msg) =>
          msg.isStreaming ? { ...msg, isStreaming: false } : msg
        ),
      }))
    );
  }, []);

  const executeGeminiTurn = useCallback(
    async ({
      conversationId,
      userMessageText,
      historyPayload,
      assistantMessageId,
    }: {
      conversationId: string;
      userMessageText: string;
      historyPayload: HistoryPayloadItem[];
      assistantMessageId: string;
    }) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);

      try {
        const result = await streamChat({
          message: userMessageText,
          history: historyPayload,
          model: selectedModel,
          signal: controller.signal,
          onStart: (resolvedModel) => {
            setConversations((prev) =>
              prev.map((conv) => {
                if (conv.id !== conversationId) return conv;
                return {
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === assistantMessageId
                      ? { ...m, model: resolvedModel }
                      : m
                  ),
                };
              })
            );
          },
          onDelta: (chunk) => {
            setConversations((prev) =>
              prev.map((conv) => {
                if (conv.id !== conversationId) return conv;
                return {
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((m) =>
                    m.id === assistantMessageId
                      ? { ...m, text: m.text + chunk }
                      : m
                  ),
                };
              })
            );
          },
        });

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, isStreaming: false, model: result.model }
                  : m
              ),
            };
          })
        );
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const errorMessage =
          err instanceof Error && err.message.trim()
            ? err.message
            : 'Kanth could not respond right now. Please try again.';

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((m) =>
                m.id === assistantMessageId
                  ? { ...m, isStreaming: false, error: errorMessage }
                  : m
              ),
            };
          })
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsGenerating(false);
        }
      }
    },
    [selectedModel]
  );

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? inputValue).trim();
      if (!text || isGenerating) return;

      const now = Date.now();
      const userMessage: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        text,
        createdAt: now,
      };
      const assistantMessage: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        text: '',
        createdAt: now + 1,
        model: selectedModel,
        isStreaming: true,
      };

      setInputValue('');
      setConfirmClearCurrent(false);
      isNearBottomRef.current = true;

      let targetConversationId = activeConversationId;
      let historyPayload: HistoryPayloadItem[] = [];

      if (activeConversation) {
        historyPayload = activeConversation.messages
          .filter((m) => !m.error && m.text.trim().length > 0)
          .map((m) => ({ role: m.role, text: m.text }));

        setConversations((prev) =>
          prev
            .map((conv) => {
              if (conv.id !== activeConversation.id) return conv;
              return {
                ...conv,
                title:
                  conv.messages.length === 0
                    ? deriveConversationTitle(text)
                    : conv.title,
                updatedAt: now,
                messages: [...conv.messages, userMessage, assistantMessage],
              };
            })
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      } else {
        const newId = createId('conv');
        targetConversationId = newId;
        const newConversation: Conversation = {
          id: newId,
          title: deriveConversationTitle(text),
          messages: [userMessage, assistantMessage],
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(newId);
      }

      if (!targetConversationId) return;

      await executeGeminiTurn({
        conversationId: targetConversationId,
        userMessageText: text,
        historyPayload,
        assistantMessageId: assistantMessage.id,
      });
    },
    [
      inputValue,
      isGenerating,
      selectedModel,
      activeConversationId,
      activeConversation,
      executeGeminiTurn,
    ]
  );

  const handleRegenerateOrRetry = useCallback(
    async (assistantMessageId: string) => {
      if (!activeConversation || isGenerating) return;
      const msgIndex = activeConversation.messages.findIndex(
        (m) => m.id === assistantMessageId
      );
      if (msgIndex <= 0) return;

      const precedingUserMessage = [...activeConversation.messages]
        .slice(0, msgIndex)
        .reverse()
        .find((m) => m.role === 'user');
      if (!precedingUserMessage) return;

      const priorIndex = activeConversation.messages.findIndex(
        (m) => m.id === precedingUserMessage.id
      );
      const historyPayload: HistoryPayloadItem[] = activeConversation.messages
        .slice(0, priorIndex)
        .filter((m) => !m.error && m.text.trim().length > 0)
        .map((m) => ({ role: m.role, text: m.text }));

      isNearBottomRef.current = true;
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== activeConversation.id) return conv;
          return {
            ...conv,
            updatedAt: Date.now(),
            messages: conv.messages.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    text: '',
                    error: undefined,
                    isStreaming: true,
                    model: selectedModel,
                    createdAt: Date.now(),
                  }
                : m
            ),
          };
        })
      );

      await executeGeminiTurn({
        conversationId: activeConversation.id,
        userMessageText: precedingUserMessage.text,
        historyPayload,
        assistantMessageId,
      });
    },
    [activeConversation, isGenerating, selectedModel, executeGeminiTurn]
  );

  const handleNewConversation = useCallback(() => {
    stopGeneration();
    setActiveConversationId(null);
    setInputValue('');
    setConfirmClearCurrent(false);
    setFocusTrigger((c) => c + 1);
  }, [stopGeneration]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) return;
      stopGeneration();
      setActiveConversationId(id);
      setConfirmClearCurrent(false);
      isNearBottomRef.current = true;
    },
    [activeConversationId, stopGeneration]
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) {
        stopGeneration();
        setActiveConversationId(null);
      }
      setConversations((prev) => prev.filter((conv) => conv.id !== id));
    },
    [activeConversationId, stopGeneration]
  );

  const handleClearCurrentConversation = useCallback(() => {
    if (!activeConversationId) return;
    stopGeneration();
    setConversations((prev) =>
      prev.filter((conv) => conv.id !== activeConversationId)
    );
    setActiveConversationId(null);
    setConfirmClearCurrent(false);
    setFocusTrigger((c) => c + 1);
  }, [activeConversationId, stopGeneration]);

  const handleClearAllConversations = useCallback(() => {
    stopGeneration();
    setConversations([]);
    setActiveConversationId(null);
    setConfirmClearCurrent(false);
    setFocusTrigger((c) => c + 1);
  }, [stopGeneration]);

  const handleSelectPrompt = useCallback(
    (prompt: SuggestedPrompt) => {
      void sendMessage(prompt.prompt);
    },
    [sendMessage]
  );

  const lastAssistantId = useMemo(() => {
    if (!activeConversation) return null;
    for (let i = activeConversation.messages.length - 1; i >= 0; i -= 1) {
      if (activeConversation.messages[i].role === 'assistant') {
        return activeConversation.messages[i].id;
      }
    }
    return null;
  }, [activeConversation]);

  const hasMessages = Boolean(
    activeConversation && activeConversation.messages.length > 0
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#101522] text-[#EDF1FA]">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onClearAllConversations={handleClearAllConversations}
      />

      {/* Main conversation column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Slim top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#1C2538] bg-[#101522]/95 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#93A1BC] transition-colors hover:bg-[#1A2334] hover:text-[#EDF1FA] lg:hidden focus-visible:outline-2 focus-visible:outline-[#A18AFF]"
              aria-label="Open conversation menu"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <KanthMark size={22} className="shrink-0" />
              <span className="font-display text-[15px] font-bold tracking-[0.05em] text-[#EDF1FA] whitespace-nowrap">
                KANTH
              </span>
            </div>

            <span className="hidden truncate text-[14px] font-medium text-[#C9D3E6] lg:block">
              {activeConversation ? activeConversation.title : 'New conversation'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {hasMessages && (
              <>
                {confirmClearCurrent ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-[#FF6574]/30 bg-[#1F1724] px-2.5 py-1 text-[12px]">
                    <span className="hidden text-[#FF6574] sm:inline">
                      Clear chat?
                    </span>
                    <button
                      type="button"
                      onClick={handleClearCurrentConversation}
                      className="rounded-md bg-[#FF6574] px-2 py-0.5 font-medium text-[#0D121E] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#FF6574] whitespace-nowrap"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearCurrent(false)}
                      className="rounded-md px-1.5 py-0.5 text-[#9AA8C2] transition-colors hover:text-[#EDF1FA] focus-visible:outline-2 focus-visible:outline-[#A18AFF] whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearCurrent(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-[#93A1BC] transition-colors hover:bg-[#1A2334] hover:text-[#FF6574] focus-visible:outline-2 focus-visible:outline-[#A18AFF] whitespace-nowrap shrink-0"
                    aria-label="Clear current conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#243047] bg-[#161E30] px-2.5 text-[12.5px] font-medium text-[#EDF1FA] transition-colors hover:border-[#A18AFF]/55 hover:bg-[#1C263B] lg:hidden focus-visible:outline-2 focus-visible:outline-[#A18AFF] whitespace-nowrap shrink-0"
              aria-label="Start a new conversation"
            >
              <Plus className="h-3.5 w-3.5 text-[#A18AFF]" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>
        </header>

        {/* Scrollable chat canvas */}
        <main
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="kanth-scroll flex flex-1 flex-col overflow-y-auto"
        >
          {hasMessages && activeConversation ? (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-7 sm:px-6 sm:py-9">
              {activeConversation.messages.map((message) => (
                <MessageItem
                  key={message.id}
                  message={message}
                  canRegenerate={
                    message.role === 'assistant' &&
                    message.id === lastAssistantId &&
                    !isGenerating
                  }
                  onRegenerate={() => void handleRegenerateOrRetry(message.id)}
                  onRetry={() => void handleRegenerateOrRetry(message.id)}
                />
              ))}
            </div>
          ) : (
            <WelcomeScreen
              onSelectPrompt={handleSelectPrompt}
              disabled={isGenerating}
            />
          )}
        </main>

        {/* Bottom input composer */}
        <Composer
          value={inputValue}
          onChange={setInputValue}
          onSend={() => void sendMessage()}
          onStop={stopGeneration}
          isGenerating={isGenerating}
          models={models}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
          autoFocusTrigger={focusTrigger}
        />
      </div>
    </div>
  );
}
