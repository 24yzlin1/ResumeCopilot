import type { MastraMessageV1 } from "@mastra/core/agent/message-list";
import type { Express, Request, Response } from "express";
import { randomUUID } from "node:crypto";

import type { RuntimeConfig } from "../../shared/config.js";
import type {
  ChatFileAttachment,
  ChatStats,
  ChatStopCause,
  ChatUsageLine,
  ToolCallRecord,
} from "../../shared/chat.js";
import type { MemoryRecord } from "../../shared/memory.js";
import type { ProfileFileRecord, ProfileRecord } from "../../shared/profile.js";
import { ResponseCode } from "../../shared/response.js";
import { readRuntimeConfig } from "../config-store.js";
import {
  buildResumeInstructions,
  type ResumePromptAttachment,
} from "../mastra/prompts/resume-prompt.js";
import { resumeAgent } from "../mastra/agents/resume-agent.js";
import { readResumeSource } from "../mastra/tools/resume-source.js";
import { readMemories } from "../memory-store.js";
import { readProfileFiles } from "../profile-file-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";
import { createSseStream, type SseStream } from "../sse.js";
import {
  appendChatMessage,
  appendChatTrace,
  appendChatUsage,
  findChatRecord,
  prepareChatRegenerate,
  readChatMessages,
  readChatTraceRounds,
  readChatUsageLines,
  readFileIds,
  readMessageText,
  toChatFileAttachment,
  type ChatMessage,
  type ChatRecord,
} from "./chats.js";

const apiPrefix = "/api";
// Longer history costs tokens on every turn; the last few rounds are enough for
// the demo conversations.
const historyLimit = 20;
const maxAttachmentCount = 5;
const maxAttachmentCharacters = 8000;
const recentUploadWindowMilliseconds = 5 * 60 * 1000;

// Messages already live in the JSONL with ids and timestamps; reuse them so the
// model sees the same conversation the user does.
function toAgentMessages(messages: ChatMessage[]): MastraMessageV1[] {
  return messages
    .filter((message) => message.content.trim().length > 0)
    .slice(-historyLimit)
    .map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      createdAt: new Date(message.createdAt),
      type: "text",
    }));
}

// Mastra adds bookkeeping fields to tool arguments; the trace UI should only
// show what the model actually passed.
function stripToolMetadata(input: unknown): unknown {
  if (typeof input !== "object" || input === null) {
    return input;
  }

  const copy: Record<string, unknown> = {
    ...(input as Record<string, unknown>),
  };

  delete copy.__mastraMetadata;
  return copy;
}

function readToolErrorMessage(result: unknown): string {
  if (typeof result === "string" && result.trim().length > 0) {
    return result;
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "message" in result &&
    typeof (result as { message?: unknown }).message === "string"
  ) {
    return (result as { message: string }).message;
  }

  return "tool execution failed";
}

// The stream reports why the loop stopped; map it onto the shared contract so
// /stats can tell "answered" apart from "hit the step budget".
function normalizeStopCause(value: unknown): ChatStopCause {
  if (value === "stop_condition" || value === "max_steps") {
    return value;
  }

  if (value === "model_finished") {
    return "model_finished";
  }

  return "unknown";
}

// Picks the user uploads that belong to this round. Prefer explicit ids from the
// client; when they are missing (stale tab, upload racing the send), fall back
// to files uploaded after the previous assistant reply.
function hasFileIdsField(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    Array.isArray((body as Record<string, unknown>).fileIds)
  );
}

function selectRoundFileAttachments(
  files: ProfileFileRecord[],
  requestedIds: string[],
  allowFallback: boolean,
  history: ChatMessage[],
): ProfileFileRecord[] {
  const uploads = files.filter((file) => file.direction === "user");

  if (!allowFallback || requestedIds.length > 0) {
    const filesById = new Map(uploads.map((file) => [file.id, file]));
    return requestedIds.flatMap((fileId) => {
      const file = filesById.get(fileId);
      return file === undefined ? [] : [file];
    });
  }

  const lastAssistant = [...history]
    .reverse()
    .find((message) => message.role === "assistant");
  const threshold =
    lastAssistant === undefined
      ? new Date(Date.now() - recentUploadWindowMilliseconds).toISOString()
      : lastAssistant.createdAt;

  return uploads
    .filter((file) => file.createdAt > threshold)
    .slice(0, maxAttachmentCount)
    .reverse();
}

// Files selected in the composer are uploaded to the profile store before the
// message is sent; inject their extracted text into this round's instructions
// so the model can answer from the attachment directly.
async function readRoundAttachments(
  profileId: string,
  fileIds: string[],
): Promise<ResumePromptAttachment[]> {
  const attachments: ResumePromptAttachment[] = [];

  for (const fileId of fileIds) {
    const source = await readResumeSource(profileId, {
      fileId,
      maxCharacters: maxAttachmentCharacters,
    }).catch((error: unknown) => {
      console.error("Failed to read chat attachment", error);
      return undefined;
    });

    if (source === undefined) {
      continue;
    }

    attachments.push({
      fileId: source.file.id,
      name: source.file.name,
      text: source.text,
      truncated: source.truncated,
    });
  }

  return attachments;
}

// The agent registers generated files through the shared store instead of
// returning them on the stream; diffing ids tells us what to send back.
async function collectGeneratedFiles(
  profileId: string,
  before: ProfileFileRecord[],
): Promise<ChatFileAttachment[]> {
  const knownIds = new Set(before.map((file) => file.id));

  try {
    const after = await readProfileFiles(profileId);

    return after
      .filter((file) => file.direction === "ai" && !knownIds.has(file.id))
      .reverse()
      .map(toChatFileAttachment);
  } catch (error) {
    console.error("Failed to read generated files", error);
    return [];
  }
}

type AgentRoundInput = {
  stream: SseStream;
  abortController: AbortController;
  chat: ChatRecord;
  profile: ProfileRecord;
  config: RuntimeConfig;
  history: ChatMessage[];
  memoriesBefore: MemoryRecord[];
  profileFilesBefore: ProfileFileRecord[];
  attachments: ResumePromptAttachment[];
};

// Shared SSE loop for a fresh message and for regenerate: only which user
// message the history ends with differs, the events and persistence are the
// same.
async function runAgentRound(input: AgentRoundInput): Promise<void> {
  const {
    stream,
    abortController,
    chat,
    profile,
    config,
    history,
    memoriesBefore,
    profileFilesBefore,
    attachments,
  } = input;
  // Captured as constants so the usage closure keeps the narrowed types.
  const activeChatId = chat.id;

  let replyText = "";
  let replyPersisted = false;
  const toolStartedAt = new Map<string, number>();
  // Usage bookkeeping: exactly one line per round, even when the round dies.
  const roundId = randomUUID();
  const roundStartedAt = Date.now();
  let stepCount = 0;
  let toolCallCount = 0;
  let usageWritten = false;
  let traceWritten = false;
  let stopCause: ChatStopCause = "unknown";
  // Mirrors the tool-call / tool-result events so the trace tab can replay a
  // finished round after a page reload.
  const toolCalls: ToolCallRecord[] = [];
  let usage:
    | Pick<ChatUsageLine, "inputTokens" | "outputTokens" | "totalTokens">
    | undefined;

  async function persistUsage(
    stopCause: ChatStopCause,
    partial: boolean,
  ): Promise<void> {
    if (usageWritten) {
      return;
    }

    usageWritten = true;

    await appendChatUsage({
      type: "usage",
      roundId,
      chatId: activeChatId,
      profileId: profile.id,
      model: config.model,
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
      totalTokens: usage?.totalTokens ?? 0,
      toolCallCount,
      stepCount,
      stopCause,
      partial,
      durationMilliseconds: Date.now() - roundStartedAt,
      createdAt: new Date().toISOString(),
    }).catch((appendError: unknown) => {
      console.error("Failed to persist usage line", appendError);
    });
  }

  // One trace line per round that actually called a tool, written next to the
  // usage line so /trace and /stats stay consistent.
  async function persistTrace(): Promise<void> {
    if (traceWritten || toolCalls.length === 0) {
      return;
    }

    traceWritten = true;

    await appendChatTrace({
      type: "trace",
      roundId,
      chatId: activeChatId,
      toolCalls,
      createdAt: new Date().toISOString(),
    }).catch((appendError: unknown) => {
      console.error("Failed to persist trace line", appendError);
    });
  }

  // save_memory writes through the shared store. Diffing ids against the
  // snapshot lets the client know what was remembered this round; announce as
  // soon as a write lands so the marker can show while the model is still
  // generating. Count and labels are cumulative because the client replaces
  // its list on every memory-write event.
  const knownMemoryIds = new Set(memoriesBefore.map((memory) => memory.id));
  const writtenMemories: MemoryRecord[] = [];

  async function announceMemories(): Promise<void> {
    const memoriesAfter = await readMemories(profile.id);
    const fresh = memoriesAfter.filter(
      (memory) => !knownMemoryIds.has(memory.id),
    );

    if (fresh.length === 0) {
      return;
    }

    for (const memory of fresh) {
      knownMemoryIds.add(memory.id);
      writtenMemories.push(memory);
    }

    stream.send("memory-write", {
      count: writtenMemories.length,
      labels: writtenMemories.map((memory) => memory.label),
    });
  }

  try {
    const result = await resumeAgent.stream(toAgentMessages(history), {
      maxSteps: Math.max(1, config.maxSteps),
      modelSettings: { temperature: config.temperature },
      abortSignal: abortController.signal,
      instructions: buildResumeInstructions(
        { profile, memories: memoriesBefore },
        {
          referenceMemories: config.memoryReferenceEnabled,
          attachments,
        },
      ),
    });

    for await (const chunk of result.fullStream) {
      switch (chunk.type) {
        case "text-delta": {
          const delta = chunk.payload.text;

          if (delta.length === 0) {
            break;
          }

          replyText += delta;
          stream.send("text-delta", { text: delta });
          break;
        }
        case "tool-call": {
          const startedAt = Date.now();
          const input = stripToolMetadata(chunk.payload.args ?? {});

          toolCallCount += 1;
          toolStartedAt.set(chunk.payload.toolCallId, startedAt);
          toolCalls.push({
            id: chunk.payload.toolCallId,
            name: chunk.payload.toolName,
            input,
            output: undefined,
            status: "running",
            startedAt,
          });
          stream.send("tool-call", {
            id: chunk.payload.toolCallId,
            name: chunk.payload.toolName,
            input,
          });
          break;
        }
        case "tool-result": {
          const startedAt = toolStartedAt.get(chunk.payload.toolCallId);
          const isError = chunk.payload.isError === true;
          const durationMilliseconds =
            startedAt === undefined ? 0 : Date.now() - startedAt;
          const errorMessage = isError
            ? readToolErrorMessage(chunk.payload.result)
            : undefined;
          const record = toolCalls.find(
            (item) => item.id === chunk.payload.toolCallId,
          );

          if (record !== undefined) {
            record.output = chunk.payload.result;
            record.durationMilliseconds = durationMilliseconds;
            record.status = isError ? "error" : "success";

            if (errorMessage !== undefined) {
              record.errorMessage = errorMessage;
            }
          }

          stream.send("tool-result", {
            id: chunk.payload.toolCallId,
            output: chunk.payload.result,
            durationMilliseconds,
            status: isError ? "error" : "success",
            errorMessage,
          });

          if (!isError && record?.name === "save_memory") {
            await announceMemories().catch((memoryError: unknown) => {
              console.error("Failed to announce saved memories", memoryError);
            });
          }
          break;
        }
        case "step-finish": {
          stepCount += 1;
          break;
        }
        case "finish": {
          const reported = chunk.payload.output.usage;

          usage = {
            inputTokens: reported.inputTokens ?? 0,
            outputTokens: reported.outputTokens ?? 0,
            totalTokens: reported.totalTokens ?? 0,
          };
          stopCause = normalizeStopCause(chunk.payload.stopCause);
          break;
        }
        case "error": {
          console.error("Resume agent stream error", chunk.payload.error);
          break;
        }
        default: {
          break;
        }
      }
    }

    const generatedFiles = await collectGeneratedFiles(
      profile.id,
      profileFilesBefore,
    );

    if (replyText.trim().length > 0 || generatedFiles.length > 0) {
      await appendChatMessage(chat.id, "assistant", replyText, generatedFiles);
      replyPersisted = true;
    }

    // Catch any memory write that completed without a save_memory tool-result
    // chunk (for example when the stream was cut short).
    await announceMemories().catch((memoryError: unknown) => {
      console.error("Failed to announce saved memories", memoryError);
    });

    // An aborted stream can end quietly, so trust the signal over the chunk.
    const abortedAfterStream = abortController.signal.aborted;

    // Persist the trace and usage lines before `done` so /trace and /stats can
    // read them immediately.
    await persistTrace();
    await persistUsage(
      abortedAfterStream ? "aborted" : stopCause,
      abortedAfterStream || stopCause === "unknown",
    );

    stream.send("done", { content: replyText, files: generatedFiles });
    stream.close();
  } catch (error) {
    const aborted = abortController.signal.aborted;
    const generatedFiles = await collectGeneratedFiles(
      profile.id,
      profileFilesBefore,
    );

    // Keep whatever the user already saw, even when generation was cut short.
    if (
      !replyPersisted &&
      (replyText.trim().length > 0 || generatedFiles.length > 0)
    ) {
      await appendChatMessage(
        chat.id,
        "assistant",
        replyText,
        generatedFiles,
      ).catch((appendError: unknown) => {
        console.error("Failed to persist partial reply", appendError);
      });
    }

    // A cut-short round still counts: tokens already spent are already spent.
    await announceMemories().catch((memoryError: unknown) => {
      console.error("Failed to announce saved memories", memoryError);
    });
    await persistTrace();
    await persistUsage(aborted ? "aborted" : "error", true);

    if (!aborted) {
      // Never forward provider errors, prompts or credentials to the client.
      console.error("Resume agent stream failed", error);
      stream.sendError(
        ResponseCode.INTERNAL_ERROR,
        "resume agent request failed",
      );
    }

    stream.close();
  }
}

async function handleChatStream(
  request: Request,
  response: Response,
): Promise<void> {
  const stream = createSseStream(response);
  const abortController = new AbortController();

  // A closed connection means the client stopped (or navigated away); stop
  // generating instead of burning tokens for nobody.
  response.on("close", () => {
    abortController.abort();
  });

  const chatId = request.params.chatId;

  if (typeof chatId !== "string" || chatId.length === 0) {
    stream.sendError(ResponseCode.CHAT_NOT_FOUND, "chat not found");
    stream.close();
    return;
  }

  const message = readMessageText(request.body);

  if (message.length === 0) {
    stream.sendError(ResponseCode.INVALID_REQUEST, "message is required");
    stream.close();
    return;
  }

  const chat = await findChatRecord(chatId);

  if (chat === undefined) {
    stream.sendError(ResponseCode.CHAT_NOT_FOUND, "chat not found");
    stream.close();
    return;
  }

  const profile = await ensureCurrentProfile();
  const config = await readRuntimeConfig();
  const memoriesBefore = await readMemories(profile.id);
  const historyBeforeSend = await readChatMessages(chat.id);
  const profileFilesBefore: ProfileFileRecord[] = await readProfileFiles(
    profile.id,
  ).catch((error: unknown) => {
    console.error("Failed to snapshot profile files", error);
    return [];
  });
  const roundFileRecords = selectRoundFileAttachments(
    profileFilesBefore,
    readFileIds(request.body),
    !hasFileIdsField(request.body),
    historyBeforeSend,
  );
  const attachments = await readRoundAttachments(
    profile.id,
    roundFileRecords.map((file) => file.id),
  );
  const userFiles = roundFileRecords.map(toChatFileAttachment);

  // Persist the user message before calling the model so a provider failure
  // still leaves the question in the conversation. POST /api/chats already
  // wrote the opening message, so skip that exact duplicate instead of showing
  // the same bubble twice.
  const lastMessage = historyBeforeSend.at(-1);
  const openingMessageAlreadyStored =
    historyBeforeSend.length === 1 &&
    lastMessage !== undefined &&
    lastMessage.role === "user" &&
    lastMessage.content === message;

  if (!openingMessageAlreadyStored) {
    await appendChatMessage(chat.id, "user", message, userFiles);
  }

  const history = await readChatMessages(chat.id);

  await runAgentRound({
    stream,
    abortController,
    chat,
    profile,
    config,
    history,
    memoriesBefore,
    profileFilesBefore,
    attachments,
  });
}

// POST /api/chats/:chatId/regenerate — drop the last assistant reply and run
// the same SSE loop again from the last user message. Emits the exact same
// events as /stream; the abandoned round does not keep a usage line.
async function handleChatRegenerate(
  request: Request,
  response: Response,
): Promise<void> {
  const stream = createSseStream(response);
  const abortController = new AbortController();

  response.on("close", () => {
    abortController.abort();
  });

  const chatId = request.params.chatId;

  if (typeof chatId !== "string" || chatId.length === 0) {
    stream.sendError(ResponseCode.CHAT_NOT_FOUND, "chat not found");
    stream.close();
    return;
  }

  const chat = await findChatRecord(chatId);

  if (chat === undefined) {
    stream.sendError(ResponseCode.CHAT_NOT_FOUND, "chat not found");
    stream.close();
    return;
  }

  const profile = await ensureCurrentProfile();
  const config = await readRuntimeConfig();
  const memoriesBefore = await readMemories(profile.id);
  const userMessage = await prepareChatRegenerate(chat.id);

  if (userMessage === undefined) {
    stream.sendError(ResponseCode.INVALID_REQUEST, "nothing to regenerate");
    stream.close();
    return;
  }

  const profileFilesBefore: ProfileFileRecord[] = await readProfileFiles(
    profile.id,
  ).catch((error: unknown) => {
    console.error("Failed to snapshot profile files", error);
    return [];
  });
  // The user message already carries the attachments of its round, so the
  // regenerated answer sees the same files the original round had.
  const attachments = await readRoundAttachments(
    profile.id,
    (userMessage.files ?? []).map((file) => file.id),
  );
  const history = await readChatMessages(chat.id);

  await runAgentRound({
    stream,
    abortController,
    chat,
    profile,
    config,
    history,
    memoriesBefore,
    profileFilesBefore,
    attachments,
  });
}

async function resolveChatId(
  request: Request,
  response: Response,
): Promise<string | undefined> {
  const chatId = request.params.chatId;

  if (typeof chatId === "string" && chatId.length > 0) {
    const chat = await findChatRecord(chatId);

    if (chat !== undefined) {
      return chat.id;
    }
  }

  sendFailure(response, ResponseCode.CHAT_NOT_FOUND, "chat not found");
  return undefined;
}

// GET /api/chats/:chatId/trace — per-round input, output and tool calls for
// the trace tab.
async function handleChatTrace(
  request: Request,
  response: Response,
): Promise<void> {
  const chatId = await resolveChatId(request, response);

  if (chatId === undefined) {
    return;
  }

  sendSuccess(response, await readChatTraceRounds(chatId));
}

// GET /api/chats/:chatId/stats — aggregated usage lines for the stats tab.
async function handleChatStats(
  request: Request,
  response: Response,
): Promise<void> {
  const chatId = await resolveChatId(request, response);

  if (chatId === undefined) {
    return;
  }

  const rounds = await readChatUsageLines(chatId);
  const stats: ChatStats = {
    roundCount: rounds.length,
    inputTokens: rounds.reduce((total, round) => total + round.inputTokens, 0),
    outputTokens: rounds.reduce(
      (total, round) => total + round.outputTokens,
      0,
    ),
    totalTokens: rounds.reduce((total, round) => total + round.totalTokens, 0),
    toolCallCount: rounds.reduce(
      (total, round) => total + round.toolCallCount,
      0,
    ),
    partialRoundCount: rounds.filter((round) => round.partial).length,
    rounds,
  };

  sendSuccess(response, stats);
}

export function registerChatStreamRoutes(app: Express): void {
  app.post(`${apiPrefix}/chats/:chatId/stream`, (request, response) => {
    void handleChatStream(request, response).catch((error: unknown) => {
      // Last resort: the response is already an SSE stream here.
      console.error("Chat stream route crashed", error);
      response.end();
    });
  });

  app.post(`${apiPrefix}/chats/:chatId/regenerate`, (request, response) => {
    void handleChatRegenerate(request, response).catch((error: unknown) => {
      console.error("Chat regenerate route crashed", error);
      response.end();
    });
  });

  app.get(`${apiPrefix}/chats/:chatId/trace`, (request, response) => {
    void handleChatTrace(request, response).catch((error: unknown) => {
      console.error("Chat trace route failed", error);
      sendFailure(response, ResponseCode.INTERNAL_ERROR, "trace unavailable");
    });
  });

  app.get(`${apiPrefix}/chats/:chatId/stats`, (request, response) => {
    void handleChatStats(request, response).catch((error: unknown) => {
      console.error("Chat stats route failed", error);
      sendFailure(response, ResponseCode.INTERNAL_ERROR, "stats unavailable");
    });
  });
}
