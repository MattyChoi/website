import type { Message } from "../types/chat";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

// The backend accepts at most 20 messages per request
const MAX_HISTORY = 20;

export class ChatBusyError extends Error {}

/**
 * Sends the conversation to the backend and calls onToken with each piece of
 * the reply as chaude generates it.
 */
export async function streamChat(
  messages: Message[],
  onToken: (text: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const history = messages
    .filter((m) => !m.error && m.content.trim() !== "")
    .slice(-MAX_HISTORY)
    .map(({ role, content }) => ({ role, content }));

  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: history }),
    signal,
  });

  if (res.status === 429) throw new ChatBusyError("rate limited");
  if (!res.ok || !res.body) throw new Error(`chat failed: ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    if (text) onToken(text);
  }
  const rest = decoder.decode();
  if (rest) onToken(rest);
}

/** Whether chaude is reachable right now. */
export async function fetchChatStatus(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/chat/status`);
    if (!res.ok) return false;
    const data = await res.json();
    return data.online === true;
  } catch {
    return false;
  }
}
