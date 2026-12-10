export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  // Set on assistant messages that are error notices, so they aren't sent back to the model
  error?: boolean;
}

export type ChatStatus = "checking" | "online" | "offline";
