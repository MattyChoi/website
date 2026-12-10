import { useEffect, useState } from "react";
import { useChat } from "../hooks/useChat";
import { fetchChatStatus } from "../api/client";
import type { ChatStatus } from "../types/chat";
import ChatWindow from "../components/chat/ChatWindow";
import ChatInput from "../components/chat/ChatInput";

const STATUS_CHECK_MS = 60_000;

const badge: Record<ChatStatus, { dot: string; label: string }> = {
  checking: { dot: "bg-slate-400 animate-pulse", label: "Checking BigBox…" },
  online: { dot: "bg-emerald-400", label: "BigBox online" },
  offline: { dot: "bg-slate-400", label: "BigBox offline" },
};

export default function Chat() {
  const { messages, loading, handleSend, clear } = useChat();
  const [status, setStatus] = useState<ChatStatus>("checking");

  useEffect(() => {
    let cancelled = false;
    const check = () =>
      fetchChatStatus().then((online) => {
        if (!cancelled) setStatus(online ? "online" : "offline");
      });
    check();
    const timer = setInterval(check, STATUS_CHECK_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <section className="bg-white dark:bg-slate-900 transition-colors duration-300 py-16">
      <div className="max-w-3xl mx-auto px-6">
        <div className="space-y-3 mb-8">
          <span
            className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full
              bg-slate-200 text-slate-600
              dark:bg-slate-800 dark:text-slate-400
              transition-colors duration-300"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${badge[status].dot}`} />
            {badge[status].label}
          </span>
          <h2
            className="text-5xl font-bold tracking-tight
              text-slate-800 dark:text-slate-100
              transition-colors duration-300"
          >
            Chat
          </h2>
          <p className="text-slate-500 dark:text-slate-400">
            Talk to Qwen running on my own GPU at home.
            {status === "offline" && " It's switched off right now, so check back later."}
          </p>
        </div>

        <ChatWindow messages={messages} loading={loading} />
        <ChatInput onSend={handleSend} loading={loading} disabled={status !== "online"} />

        {messages.length > 0 && (
          <button
            type="button"
            onClick={clear}
            disabled={loading}
            className="mt-3 text-sm text-slate-500 hover:text-slate-800
              dark:text-slate-400 dark:hover:text-slate-200 disabled:opacity-50"
          >
            Clear conversation
          </button>
        )}
      </div>
    </section>
  );
}
