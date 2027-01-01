import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, ArrowRight, Loader2, HelpCircle } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface AssistantWidgetProps {
  currentTool: string;
  onSelectTool: (toolId: string) => void;
}

interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  navigateTo?: string;
}

const QUICK_PROMPTS_ID = [
  'Saya mau kompres PDF',
  'Gabungin beberapa PDF',
  'Tanda tangan PDF',
  'Buat pas foto 3x4',
];

const QUICK_PROMPTS_EN = [
  'I want to compress a PDF',
  'Merge multiple PDFs',
  'Sign a PDF document',
  'Make a 3x4 ID photo',
];

/**
 * Safely renders inline markdown (**bold**, *italic*, `code`) into React nodes
 * without dangerouslySetInnerHTML.
 */
function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-surface-300 border border-border text-emerald-300 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-zinc-100">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const AssistantWidget: React.FC<AssistantWidgetProps> = ({ currentTool, onSelectTool }) => {
  const { lang } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'model',
      text:
        lang === 'en'
          ? 'Hi! Tell me what you need (e.g. **compress PDF** or **sign document**) and I will open the right tool for you.'
          : 'Halo! Ceritain aja lagi butuh apa (misal: **saya mau kompres PDF** atau **tanda tangan dokumen**), nanti langsung gw bukain halamannya.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, isLoading]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentTool,
          lang,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Assistant request failed');
      }

      const replyText =
        typeof data.reply === 'string' && data.reply.trim()
          ? data.reply.trim()
          : lang === 'en'
            ? 'Done!'
            : 'Siap!';

      const targetTool = typeof data.navigateTo === 'string' ? data.navigateTo : undefined;

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: replyText,
          navigateTo: targetTool,
        },
      ]);

      if (targetTool && targetTool !== currentTool) {
        setNavigatingTo(targetTool);
        setTimeout(() => {
          onSelectTool(targetTool);
          setNavigatingTo(null);
        }, 550);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text:
            lang === 'en'
              ? 'Sorry, the assistant could not respond right now. Please try again.'
              : 'Maaf, asisten lagi nggak bisa merespons sekarang. Coba bentar lagi ya.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const quickPrompts = lang === 'en' ? QUICK_PROMPTS_EN : QUICK_PROMPTS_ID;

  // Compact hoverable prompt card on the right side when closed
  if (!isOpen) {
    return (
      <div className="fixed right-4 bottom-5 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 z-40">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={lang === 'en' ? 'Open Assistant' : 'Buka Asisten'}
          className="group w-[220px] sm:w-[232px] text-left rounded-2xl bg-surface-100/95 hover:bg-surface-50/95 backdrop-blur-md border border-border-strong hover:border-emerald-500/50 p-3.5 shadow-elevated transition-all duration-200 hover:-translate-x-1"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 w-7 h-7 shrink-0 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition">
              <HelpCircle className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white leading-snug">
                {lang === 'en' ? 'Need help?' : 'Bingung pilih tool?'}
              </p>
              <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                {lang === 'en'
                  ? 'Ask Assistant to find & open the right tool.'
                  : 'Tanya Asisten, langsung dibukain halamannya.'}
              </p>
              <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 group-hover:text-emerald-300">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Chat Assistant' : 'Tanya Asisten'}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </div>
        </button>
      </div>
    );
  }

  // Hovering Right-Side Overlay Modal (does not shift main layout)
  return (
    <aside
      aria-label="DocuCraft Assistant"
      className="fixed right-3 sm:right-5 top-16 bottom-4 z-50 w-[calc(100vw-1.5rem)] sm:w-[360px] bg-surface-200/95 backdrop-blur-md border border-border-strong rounded-2xl shadow-elevated flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-border bg-surface-100/90 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <MessageSquare className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white leading-tight">
              {lang === 'en' ? 'DocuCraft Assistant' : 'Asisten DocuCraft'}
            </h3>
            <p className="text-xs font-mono text-zinc-400">
              {navigatingTo
                ? lang === 'en'
                  ? `Opening ${navigatingTo}...`
                  : `Membuka ${navigatingTo}...`
                : lang === 'en'
                  ? 'Auto-Navigate Helper'
                  : 'Bantuan Navigasi Cepat'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label={lang === 'en' ? 'Close assistant' : 'Tutup asisten'}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-surface-50 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-emerald-500/20 text-emerald-50 border border-emerald-500/30 rounded-br-sm'
                  : 'bg-surface-100 text-zinc-200 border border-border rounded-bl-sm'
              }`}
            >
              {renderInlineMarkdown(msg.text)}
            </div>
            {msg.navigateTo && (
              <button
                type="button"
                onClick={() => onSelectTool(msg.navigateTo!)}
                className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-100 hover:bg-surface-50 border border-emerald-500/30 text-xs font-mono text-emerald-400 transition"
              >
                <span>/{msg.navigateTo}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start">
            <div className="rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-surface-100 border border-border text-zinc-400 text-sm flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              <span>{lang === 'en' ? 'Thinking...' : 'Sebentar ya...'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick suggestions */}
      {messages.length <= 1 && !isLoading && (
        <div className="px-3.5 pb-2.5 flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              className="text-xs px-3 py-1.5 rounded-full bg-surface-100 hover:bg-surface-50 border border-border text-zinc-300 hover:text-white transition"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-border bg-surface-100/70 flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={lang === 'en' ? 'Ask or type a task...' : 'Ketik kebutuhan kamu...'}
          disabled={isLoading}
          className="flex-1 bg-surface-300 border border-border rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50 transition"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          aria-label="Send message"
          className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500 text-zinc-950 transition"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
