import type { Express } from "express";
import { randomUUID } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type {
  ChatFileAttachment,
  ChatTraceLine,
  ChatTraceRound,
  ChatUsageLine,
  ToolCallRecord,
} from "../../shared/chat.js";
import type { ProfileFileRecord } from "../../shared/profile.js";
import { ResponseCode } from "../../shared/response.js";
import { readJsonFile, writeJsonFile } from "../json-store.js";
import { appendJsonlFile, readJsonlFile } from "../jsonl-store.js";
import { readProfileFiles } from "../profile-file-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";
import { resolveDataDir } from "../resolve-data-dir.js";

const apiPrefix = "/api";
const chatsFileName = "chats.json";
const chatTitleMaxLength = 40;
const maxAttachedFiles = 5;

export type ChatRole = "user" | "assistant";

// One JSONL line per message. The chat stream route appends through the same
// helpers so both paths write an identical shape.
export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  files?: ChatFileAttachment[];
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

function createChatMessage(
  role: ChatRole,
  content: string,
  files?: ChatFileAttachment[],
): ChatMessage {
  return {
    id: randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
    ...(files !== undefined && files.length > 0 ? { files } : {}),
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

// One trace-tab entry per round. A round's lines are written in order (user
// message, assistant reply, optional trace line, then the usage line that
// closes it), so walking the file in order rebuilds rounds that never called
// a tool as well.
export async function readChatTraceRounds(
  chatId: string,
): Promise<ChatTraceRound[]> {
  const lines = await readJsonlFile<ChatJsonlLine>(messagesPath(chatId));
  const rounds: ChatTraceRound[] = [];
  let userContent = "";
  let assistantContent = "";
  let toolCalls: ToolCallRecord[] = [];

  for (const line of lines) {
    if (isChatMessage(line)) {
      if (line.role === "user") {
        userContent = line.content;
      } else {
        assistantContent =
          assistantContent.length > 0
            ? `${assistantContent}\n\n${line.content}`
            : line.content;
      }
      continue;
    }

    if (line.type === "trace") {
      toolCalls = line.toolCalls;
      continue;
    }

    rounds.push({
      roundId: line.roundId,
      createdAt: line.createdAt,
      userContent,
      assistantContent,
      inputTokens: line.inputTokens,
      outputTokens: line.outputTokens,
      toolCalls,
    });
    userContent = "";
    assistantContent = "";
    toolCalls = [];
  }

  return rounds;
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
  files?: ChatFileAttachment[],
): Promise<ChatMessage> {
  const chatMessage = createChatMessage(role, content, files);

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

// Rewrites the whole file through a temp file so a regenerate never leaves a
// half-truncated conversation behind.
async function writeChatJsonlLines(
  chatId: string,
  lines: ChatJsonlLine[],
): Promise<void> {
  const path = messagesPath(chatId);
  const tempPath = `${path}.tmp`;
  const content =
    lines.length === 0
      ? ""
      : `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`;

  await mkdir(dirname(path), { recursive: true });
  await writeFile(tempPath, content, "utf8");
  await rename(tempPath, path);
}

// Regenerate replaces the last assistant reply: drop the trailing assistant
// message plus the trace / usage lines that closed its round, and hand back
// the user message the new round should answer. Returns undefined when the
// conversation has no user message to regenerate from.
export async function prepareChatRegenerate(
  chatId: string,
): Promise<ChatMessage | undefined> {
  const path = messagesPath(chatId);
  const lines = await readJsonlFile<ChatJsonlLine>(path);
  let cutIndex = lines.length;

  while (cutIndex > 0) {
    const line = lines[cutIndex - 1];

    if (isChatMessage(line) && line.role === "user") {
      break;
    }

    cutIndex -= 1;
  }

  if (cutIndex === 0) {
    return undefined;
  }

  const userMessage = lines[cutIndex - 1] as ChatMessage;

  if (cutIndex < lines.length) {
    await writeChatJsonlLines(chatId, lines.slice(0, cutIndex));
  }

  return userMessage;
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

// File ids attached to a message body, in request order, bounded and deduped.
export function readFileIds(body: unknown): string[] {
  if (typeof body !== "object" || body === null || !("fileIds" in body)) {
    return [];
  }

  const value = (body as Record<string, unknown>).fileIds;

  if (!Array.isArray(value)) {
    return [];
  }

  const ids = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return [...new Set(ids)].slice(0, maxAttachedFiles);
}

export function toChatFileAttachment(
  file: ProfileFileRecord,
): ChatFileAttachment {
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
  };
}

// Resolves uploaded (user direction) file ids into chat attachment metadata so
// the message can render file cards and survive a reload.
export async function resolveUserFileAttachments(
  fileIds: string[],
): Promise<ChatFileAttachment[]> {
  if (fileIds.length === 0) {
    return [];
  }

  const profile = await ensureCurrentProfile();
  const files = await readProfileFiles(profile.id);
  const filesById = new Map(
    files
      .filter((file) => file.direction === "user")
      .map((file) => [file.id, file]),
  );

  return fileIds.flatMap((fileId) => {
    const file = filesById.get(fileId);

    return file === undefined ? [] : [toChatFileAttachment(file)];
  });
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
    const userFiles = await resolveUserFileAttachments(
      readFileIds(request.body),
    );
    const chatMessage = createChatMessage("user", message, userFiles);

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

    const userFiles = await resolveUserFileAttachments(
      readFileIds(request.body),
    );
    const chatMessage = createChatMessage("user", message, userFiles);

    await appendJsonlFile(messagesPath(chat.id), chatMessage);
    sendSuccess(response, chatMessage);
  });
}
