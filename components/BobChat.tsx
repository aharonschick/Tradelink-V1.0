"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

type ChatMessage = { role: "user" | "assistant"; content: string };

const GREETING = "Hi, I'm Bob! Tell me what needs fixing or what you need help with, and I'll point you in the right direction.";
const MAX_HISTORY = 20;

export default function BobChat() {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session?.user);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, sending, open]);

  useEffect(() => {
    if (open && isLoggedIn) inputRef.current?.focus();
  }, [open, isLoggedIn]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending || !supabase) return;

    const next = [...messages, { role: "user" as const, content: text }].slice(-MAX_HISTORY);
    setMessages(next);
    setInput("");
    setError("");
    setSending(true);

    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const res = await fetch("/api/bob/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ messages: next, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.reply !== "string") {
        setError(data.error || t("Bob couldn't answer right now. Please try again."));
        return;
      }
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch {
      setError(t("Bob couldn't answer right now. Please try again."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 print:hidden">
      {open && (
        <div
          role="dialog"
          aria-label={t("Chat with Bob")}
          className="w-[calc(100vw-2rem)] sm:w-[360px] h-[min(520px,calc(100vh-7rem))] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center gap-3 px-4 py-3 bg-[#0B1F44] text-white">
            <img src="/bob-avatar.webp" alt="" className="w-9 h-9 rounded-full bg-blue-100" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm leading-tight">{t("Bob")}</p>
              <p className="text-xs text-blue-200 leading-tight">{t("TradeLink assistant")}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("Close chat")}
              className="p-1.5 rounded-lg hover:bg-white/10"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50">
            <Bubble role="assistant" content={t(GREETING)} />
            {messages.map((m, i) => (
              <Bubble key={i} role={m.role} content={m.content} />
            ))}
            {sending && (
              <div className="flex gap-1 px-3 py-2.5 bg-white border border-slate-200 rounded-2xl rounded-bl-sm w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
              </div>
            )}
            {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
          </div>

          {isLoggedIn ? (
            <form onSubmit={send} className="flex items-end gap-2 p-3 border-t border-slate-200 bg-white">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder={t("Ask Bob anything...")}
                className="flex-1 resize-none max-h-28 text-sm border border-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                className="bg-[#0B1F44] text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-blue-800 disabled:opacity-40 transition"
              >
                {t("Send")}
              </button>
            </form>
          ) : (
            <div className="p-3 border-t border-slate-200 bg-white">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="block text-center bg-[#0B1F44] text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-blue-800 transition"
              >
                {t("Sign in to chat with Bob")}
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="relative mb-3 bg-white border border-slate-200 text-[#0B1F44] text-sm font-semibold px-4 py-2 rounded-2xl rounded-br-sm shadow-lg hover:bg-blue-50 transition"
          >
            {t("How can I help you?")}
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? t("Close chat with Bob") : t("Chat with Bob")}
          aria-expanded={open}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-blue-100 border-2 border-white shadow-xl ring-1 ring-slate-200 overflow-hidden hover:scale-105 transition"
        >
          <img src="/bob-avatar.webp" alt="" className="w-full h-full object-cover" />
        </button>
      </div>
    </div>
  );
}

function Bubble({ role, content }: ChatMessage) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap text-sm px-3 py-2 rounded-2xl ${
          mine
            ? "bg-[#0B1F44] text-white rounded-br-sm"
            : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
        }`}
      >
        {content}
      </p>
    </div>
  );
}
