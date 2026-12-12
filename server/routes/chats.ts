import type { Express } from "express";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

import { ResponseCode } from "../../shared/response.js";
import { readJsonFile, writeJsonFile } from "../json-store.js";
import { appendJsonlFile, readJsonlFile } from "../jsonl-store.js";
import { sendFailure, sendSuccess } from "../response.js";
import { resolveDataDir } from "../resolve-data-dir.js";

const apiPrefix = "/api";
const chatsFileName = "chats.json";
const chatTitleMaxLength = 40;

type ChatRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
};

type ChatRecord = {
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

async function readChats(): Promise<ChatRecord[]> {
  const chats = await readJsonFile<ChatRecord[]>(
    join(resolveDataDir(), chatsFileName),
    [],
  );

  return chats.map(toChatRecord);
}

async function writeChats(chats: ChatRecord[]): Promise<void> {
  await writeJsonFile(join(resolveDataDir(), chatsFileName), chats);
}

async function readChatMessages(chatId: string): Promise<ChatMessage[]> {
  return readJsonlFile<ChatMessage>(messagesPath(chatId));
}

function readMessageText(body: unknown): string {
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

// TODO(owner B): replace the echo path with the resume agent loop. The SSE
// route is registered in routes/chat-stream.ts.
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
