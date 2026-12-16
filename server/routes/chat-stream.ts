import type { MastraMessageV1 } from "@mastra/core/agent/message-list";
import type { Express, Request, Response } from "express";
import { randomUUID } from "node:crypto";

import type {
  ChatStats,
  ChatStopCause,
  ChatTraceRound,
  ChatUsageLine,
  ToolCallRecord,
} from "../../shared/chat.js";
import { ResponseCode } from "../../shared/response.js";
import { readRuntimeConfig } from "../config-store.js";
import { buildResumeInstructions } from "../mastra/prompts/resume-prompt.js";
import { resumeAgent } from "../mastra/agents/resume-agent.js";
import { readMemories } from "../memory-store.js";
import { registerGeneratedFile } from "../profile-file-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";
import { createSseStream } from "../sse.js";
import {
  appendChatMessage,
  appendChatTrace,
  appendChatUsage,
  findChatRecord,
  readChatMessages,
  readChatTraceLines,
  readChatUsageLines,
  readMessageText,
  type ChatMessage,
} from "./chats.js";

const apiPrefix = "/api";
// Longer history costs tokens on every turn; the last few rounds are enough for
// the demo conversations.
const historyLimit = 20;
// Adopted replies become markdown files; keep a generous but bounded limit.
const maxAdoptLength = 20_000;
const defaultAdoptTitle = "简历修改建议";

// Messages already live in the JSONL with ids and timestamps; reuse them so the
// model sees the same conversation the user does.
function toAgentMessages(messages: ChatMessage[]): MastraMessageV1[] {
  return messages.slice(-historyLimit).map((message) => ({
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

function readTextField(body: unknown, field: string): string {
  if (typeof body === "object" && body !== null && field in body) {
    const value = (body as Record<string, unknown>)[field];

    if (typeof value === "string") {
      return value.trim();
    }
  }

  return "";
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
  // Captured as constants so the usage closure keeps the narrowed types.
  const activeChatId = chat.id;

  // Persist the user message before calling the model so a provider failure
  // still leaves the question in the conversation. POST /api/chats already
  // wrote the opening message, so skip that exact duplicate instead of showing
  // the same bubble twice.
  const historyBeforeSend = await readChatMessages(chat.id);
  const lastMessage = historyBeforeSend.at(-1);
  const openingMessageAlreadyStored =
    historyBeforeSend.length === 1 &&
    lastMessage !== undefined &&
    lastMessage.role === "user" &&
    lastMessage.content === message;

  if (!openingMessageAlreadyStored) {
    await appendChatMessage(activeChatId, "user", message);
  }

  const history = await readChatMessages(chat.id);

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

  try {
    const result = await resumeAgent.stream(toAgentMessages(history), {
      maxSteps: Math.max(1, config.maxSteps),
      modelSettings: { temperature: config.temperature },
      abortSignal: abortController.signal,
      instructions: buildResumeInstructions(
        { profile, memories: memoriesBefore },
        { referenceMemories: config.memoryReferenceEnabled },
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

    if (replyText.trim().length > 0) {
      await appendChatMessage(chat.id, "assistant", replyText);
      replyPersisted = true;
    }

    // save_memory writes through the shared store; diffing ids is enough to
    // tell the client what was remembered during this round.
    const memoriesAfter = await readMemories(profile.id);
    const knownIds = new Set(memoriesBefore.map((memory) => memory.id));
    const written = memoriesAfter.filter((memory) => !knownIds.has(memory.id));

    if (written.length > 0) {
      stream.send("memory-write", {
        count: written.length,
        labels: written.map((memory) => memory.label),
      });
    }

    // An aborted stream can end quietly, so trust the signal over the chunk.
    const abortedAfterStream = abortController.signal.aborted;

    // Persist the trace and usage lines before `done` so /trace and /stats can
    // read them immediately.
    await persistTrace();
    await persistUsage(
      abortedAfterStream ? "aborted" : stopCause,
      abortedAfterStream || stopCause === "unknown",
    );

    stream.send("done", { content: replyText });
    stream.close();
  } catch (error) {
    const aborted = abortController.signal.aborted;

    // Keep whatever the user already saw, even when generation was cut short.
    if (!replyPersisted && replyText.trim().length > 0) {
      await appendChatMessage(chat.id, "assistant", replyText).catch(
        (appendError: unknown) => {
          console.error("Failed to persist partial reply", appendError);
        },
      );
    }

    // A cut-short round still counts: tokens already spent are already spent.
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

// GET /api/chats/:chatId/trace — tool-call history for the trace tab.
async function handleChatTrace(
  request: Request,
  response: Response,
): Promise<void> {
  const chatId = await resolveChatId(request, response);

  if (chatId === undefined) {
    return;
  }

  const lines = await readChatTraceLines(chatId);
  const rounds: ChatTraceRound[] = lines.map((line) => ({
    roundId: line.roundId,
    createdAt: line.createdAt,
    toolCalls: line.toolCalls,
  }));

  sendSuccess(response, rounds);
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

// POST /api/chats/:chatId/adopt — save one assistant reply as a resume file.
// It goes through owner A's asset store, so the file shows up under "AI 发给我的文件".
async function handleAdoptReply(
  request: Request,
  response: Response,
): Promise<void> {
  const chatId = await resolveChatId(request, response);

  if (chatId === undefined) {
    return;
  }

  const content = readTextField(request.body, "content");

  if (content.length === 0 || content.length > maxAdoptLength) {
    sendFailure(response, ResponseCode.INVALID_REQUEST, "content is required");
    return;
  }

  const requestedTitle = readTextField(request.body, "title");
  const baseTitle =
    requestedTitle.length > 0 ? requestedTitle : defaultAdoptTitle;
  const name = baseTitle.toLowerCase().endsWith(".md")
    ? baseTitle
    : `${baseTitle}.md`;
  const profile = await ensureCurrentProfile();
  const record = await registerGeneratedFile({
    profileId: profile.id,
    name,
    content,
    mimeType: "text/markdown",
    chatId,
  });

  sendSuccess(response, record);
}

export function registerChatStreamRoutes(app: Express): void {
  app.post(`${apiPrefix}/chats/:chatId/stream`, (request, response) => {
    void handleChatStream(request, response).catch((error: unknown) => {
      // Last resort: the response is already an SSE stream here.
      console.error("Chat stream route crashed", error);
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

  app.post(`${apiPrefix}/chats/:chatId/adopt`, (request, response) => {
    void handleAdoptReply(request, response).catch((error: unknown) => {
      console.error("Chat adopt route failed", error);
      sendFailure(response, ResponseCode.INTERNAL_ERROR, "adopt failed");
    });
  });
}
