import type { Message } from "../../types/chat";

interface Props {
  message: Message;
  // True while waiting for the first words of this reply
  pending?: boolean;
}

export default function MessageBubble({ message, pending = false }: Props) {
  const isUser = message.role === "user";

  const style = isUser
    ? "bg-blue-600 text-white"
    : message.error
      ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
      : "bg-gray-200 text-gray-900 dark:bg-slate-700 dark:text-slate-100";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`px-4 py-2 rounded-xl max-w-md whitespace-pre-wrap break-words ${style}`}>
        {pending ? <span className="animate-pulse">Thinking…</span> : message.content}
      </div>
    </div>
  );
}
