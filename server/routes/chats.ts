import type { Express } from "express";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

import type { ChatTraceLine, ChatUsageLine } from "../../shared/chat.js";
import { ResponseCode } from "../../shared/response.js";
import { readJsonFile, writeJsonFile } from "../json-store.js";
import { appendJsonlFile, readJsonlFile } from "../jsonl-store.js";
import { sendFailure, sendSuccess } from "../response.js";
import { resolveDataDir } from "../resolve-data-dir.js";

const apiPrefix = "/api";
const chatsFileName = "chats.json";
const chatTitleMaxLength = 40;

export type ChatRole = "user" | "assistant";

// One JSONL line per message. The chat stream route appends through the same
// helpers so both paths write an identical shape.
export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
};

// A conversation JSONL holds message lines plus one usage line and, when the
// round called a tool, one trace line.
export type ChatJsonlLine = ChatMessage | ChatUsageLine | ChatTraceLine;

export type ChatRecord = {
  id: string;
  title: string;
  createdAt: string;
};

type ChatDetail = ChatRecord & {
  messages: ChatMessage[];
};

function createChatMessage(role: ChatRole, content: string): ChatMessage {
  return {
    id: randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  };
}

function toChatRecord(chat: ChatRecord): ChatRecord {
  return { id: chat.id, title: chat.title, createdAt: chat.createdAt };
}

function messagesPath(chatId: string): string {
  return join(resolveDataDir(), "chats", `${chatId}.jsonl`);
}

export async function readChats(): Promise<ChatRecord[]> {
  const chats = await readJsonFile<ChatRecord[]>(
    join(resolveDataDir(), chatsFileName),
    [],
  );

  return chats.map(toChatRecord);
}

async function writeChats(chats: ChatRecord[]): Promise<void> {
  await writeJsonFile(join(resolveDataDir(), chatsFileName), chats);
}

function isChatMessage(line: ChatJsonlLine): line is ChatMessage {
  return "role" in line;
}

// Usage lines are telemetry, not conversation: the chat view and the agent
// history must never see them.
export async function readChatMessages(chatId: string): Promise<ChatMessage[]> {
  const lines = await readJsonlFile<ChatJsonlLine>(messagesPath(chatId));

  return lines.filter(isChatMessage);
}

// Owner C's /stats aggregation reads usage lines through this helper.
export async function readChatUsageLines(
  chatId: string,
): Promise<ChatUsageLine[]> {
  const lines = await readJsonlFile<ChatJsonlLine>(messagesPath(chatId));

  return lines.filter(
    (line): line is ChatUsageLine => "type" in line && line.type === "usage",
  );
}

// Tool-call history for the trace tab.
export async function readChatTraceLines(
  chatId: string,
): Promise<ChatTraceLine[]> {
  const lines = await readJsonlFile<ChatJsonlLine>(messagesPath(chatId));

  return lines.filter(
    (line): line is ChatTraceLine => "type" in line && line.type === "trace",
  );
}

export async function findChatRecord(
  chatId: string,
): Promise<ChatRecord | undefined> {
  const chats = await readChats();

  return chats.find((item) => item.id === chatId);
}

// Appends one message line. Only the stream route and the legacy message route
// call this, so the JSONL stays the single source of truth for a conversation.
export async function appendChatMessage(
  chatId: string,
  role: ChatRole,
  content: string,
): Promise<ChatMessage> {
  const chatMessage = createChatMessage(role, content);

  await appendJsonlFile(messagesPath(chatId), chatMessage);
  return chatMessage;
}

// Exactly one usage line per round, written even when the round was cut short.
export async function appendChatUsage(line: ChatUsageLine): Promise<void> {
  await appendJsonlFile(messagesPath(line.chatId), line);
}

// One trace line per round that called at least one tool.
export async function appendChatTrace(line: ChatTraceLine): Promise<void> {
  await appendJsonlFile(messagesPath(line.chatId), line);
}

export function readMessageText(body: unknown): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof (body as { message?: unknown }).message === "string"
  ) {
    return (body as { message: string }).message.trim();
  }

  return "";
}

// The agent loop lives in chat-stream.ts. The legacy echo route below stays only
// until owner D switches Chat.svelte to streamChatReply; drop it afterwards.
export function registerChatRoutes(app: Express): void {
  app.get(`${apiPrefix}/chats`, async (_request, response) => {
    sendSuccess(response, await readChats());
  });

  app.get(`${apiPrefix}/chats/:chatId`, async (request, response) => {
    const chats = await readChats();
    const chat = chats.find((item) => item.id === request.params.chatId);

    if (chat === undefined) {
      sendFailure(response, ResponseCode.CHAT_NOT_FOUND, "chat not found");
      return;
    }

    const detail: ChatDetail = {
      ...chat,
      messages: await readChatMessages(chat.id),
    };

    sendSuccess(response, detail);
  });

  app.post(`${apiPrefix}/chats`, async (request, response) => {
    const message = readMessageText(request.body);

    if (message.length === 0) {
      sendFailure(
        response,
        ResponseCode.INVALID_REQUEST,
        "message is required",
      );
      return;
    }

    const chats = await readChats();
    const chat: ChatRecord = {
      id: randomUUID(),
      title: message.slice(0, chatTitleMaxLength),
      createdAt: new Date().toISOString(),
    };
    const chatMessage = createChatMessage("user", message);

    await appendJsonlFile(messagesPath(chat.id), chatMessage);
    await writeChats([chat, ...chats]);
    sendSuccess(response, { ...chat, messages: [chatMessage] });
  });

  app.post(`${apiPrefix}/chats/:chatId/messages`, async (request, response) => {
    const message = readMessageText(request.body);

    if (message.length === 0) {
      sendFailure(
        response,
        ResponseCode.INVALID_REQUEST,
        "message is required",
      );
      return;
    }

    const chats = await readChats();
    const chat = chats.find((item) => item.id === request.params.chatId);

    if (chat === undefined) {
      sendFailure(response, ResponseCode.CHAT_NOT_FOUND, "chat not found");
      return;
    }

    const chatMessage = createChatMessage("user", message);

    await appendJsonlFile(messagesPath(chat.id), chatMessage);
    sendSuccess(response, chatMessage);
  });
}
