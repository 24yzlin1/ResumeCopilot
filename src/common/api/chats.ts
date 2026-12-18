import type { ChatStats, ChatTraceRound } from "$shared/chat";

import { endpoints } from "./endpoints";
import { request } from "./rest-client";
import type { Chat, ChatMessage, ChatSummary } from "./types";

export async function listChats(): Promise<ChatSummary[]> {
  return request<ChatSummary[]>(endpoints.chats());
}

export async function getChat(chatId: string): Promise<Chat> {
  return request<Chat>(endpoints.chat(chatId));
}

export async function createChat(
  message: string,
  fileIds: string[] = [],
): Promise<Chat> {
  return request<Chat>(endpoints.chats(), {
    method: "POST",
    body: { message, fileIds },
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

// Sub-resources reuse the encoded chat path so owner A only owns base paths;
// promote these to endpoints.ts once A agrees on naming.
export async function getChatTrace(chatId: string): Promise<ChatTraceRound[]> {
  return request<ChatTraceRound[]>(`${endpoints.chat(chatId)}/trace`);
}

export async function getChatStats(chatId: string): Promise<ChatStats> {
  return request<ChatStats>(`${endpoints.chat(chatId)}/stats`);
}
