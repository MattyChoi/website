import { useState } from "react";
import type { Message } from "../types/chat";
import { ChatBusyError, streamChat } from "../api/client";

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  async function handleSend(content: string) {
    if (loading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content,
    };
    const history = [...messages, userMessage];

    // Add an empty reply right away and fill it in as words arrive
    const botId = crypto.randomUUID();
    setMessages([...history, { id: botId, role: "assistant", content: "" }]);
    setLoading(true);

    const updateBot = (change: (m: Message) => Message) =>
      setMessages((prev) => prev.map((m) => (m.id === botId ? change(m) : m)));

    try {
      await streamChat(history, (text) =>
        updateBot((m) => ({ ...m, content: m.content + text }))
      );
    } catch (err) {
      console.error(err);
      const notice =
        err instanceof ChatBusyError
          ? "You're sending messages too quickly. Please wait a minute and try again."
          : "Something went wrong. Please try again.";
      // Keep any partial reply; only show the notice if nothing arrived
      updateBot((m) => (m.content ? m : { ...m, content: notice, error: true }));
    } finally {
      setLoading(false);
    }
  }

  function clear() {
    if (!loading) setMessages([]);
  }

  return { messages, loading, handleSend, clear };
}
