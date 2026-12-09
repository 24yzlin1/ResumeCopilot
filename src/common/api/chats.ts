import { endpoints } from "./endpoints";
import { request } from "./rest-client";
import type { Chat, ChatMessage, ChatSummary } from "./types";

export async function listChats(): Promise<ChatSummary[]> {
  return request<ChatSummary[]>(endpoints.chats());
}

export async function getChat(chatId: string): Promise<Chat> {
  return request<Chat>(endpoints.chat(chatId));
}

export async function createChat(message: string): Promise<Chat> {
  return request<Chat>(endpoints.chats(), {
    method: "POST",
    body: { message },
  });
}

export async function sendChatMessage(
  chatId: string,
  message: string,
): Promise<ChatMessage> {
  return request<ChatMessage>(endpoints.chatMessages(chatId), {
    method: "POST",
    body: { message },
  });
}
