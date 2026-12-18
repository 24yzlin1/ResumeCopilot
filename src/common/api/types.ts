import type { ChatFileAttachment } from "$shared/chat";

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  files?: ChatFileAttachment[];
}

export interface Chat {
  id: string;
  title: string;
  createdAt: string;
  messages: ChatMessage[];
}

export type ChatSummary = Omit<Chat, "messages">;
