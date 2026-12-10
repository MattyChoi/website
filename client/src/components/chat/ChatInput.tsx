import { useState } from "react";

interface Props {
  onSend: (message: string) => void;
  loading: boolean;
  disabled?: boolean;
}

// The backend rejects messages longer than this
const MAX_LENGTH = 4000;

export default function ChatInput({ onSend, loading, disabled = false }: Props) {
  const [input, setInput] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;

    onSend(input.trim());
    setInput("");
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 mt-4">
      <input
        className="flex-grow border rounded px-3 py-2
          border-slate-300 bg-white text-slate-800
          dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100
          disabled:opacity-60"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={disabled ? "Chat is unavailable right now" : "Ask something..."}
        maxLength={MAX_LENGTH}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={loading || disabled || !input.trim()}
        className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
      >
        {loading ? "..." : "Send"}
      </button>
    </form>
  );
}
