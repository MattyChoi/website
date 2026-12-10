import { useEffect, useRef } from "react";
import type { Message } from "../../types/chat";
import MessageBubble from "./MessageBubble.tsx";

interface Props {
  messages: Message[];
  loading: boolean;
}

export default function ChatWindow({ messages, loading }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the newest words in view as the reply streams in
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <div
      ref={scrollRef}
      className="h-[55vh] overflow-y-auto space-y-4 p-4 rounded-2xl border
        border-slate-200 bg-slate-50
        dark:border-slate-700 dark:bg-slate-800/50
        transition-colors duration-300"
    >
      {messages.length === 0 ? (
        <p className="h-full flex items-center justify-center text-sm text-slate-400">
          Ask me anything to get started.
        </p>
      ) : (
        messages.map((msg, i) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            pending={loading && i === messages.length - 1 && msg.content === ""}
          />
        ))
      )}
    </div>
  );
}
