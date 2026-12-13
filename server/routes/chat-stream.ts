import type { MastraMessageV1 } from "@mastra/core/agent/message-list";
import type { Express, Request, Response } from "express";
import { randomUUID } from "node:crypto";

import type { ChatStopCause, ChatUsageLine } from "../../shared/chat.js";
import { ResponseCode } from "../../shared/response.js";
import { readRuntimeConfig } from "../config-store.js";
import { buildResumeInstructions } from "../mastra/prompts/resume-prompt.js";
import { resumeAgent } from "../mastra/agents/resume-agent.js";
import { readMemories } from "../memory-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { createSseStream } from "../sse.js";
import {
  appendChatMessage,
  appendChatUsage,
  findChatRecord,
  readChatMessages,
  readMessageText,
  type ChatMessage,
} from "./chats.js";

const apiPrefix = "/api";
// Longer history costs tokens on every turn; the last few rounds are enough for
// the demo conversations.
const historyLimit = 20;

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
  let stopCause: ChatStopCause = "unknown";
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
          toolCallCount += 1;
          toolStartedAt.set(chunk.payload.toolCallId, Date.now());
          stream.send("tool-call", {
            id: chunk.payload.toolCallId,
            name: chunk.payload.toolName,
            input: stripToolMetadata(chunk.payload.args ?? {}),
          });
          break;
        }
        case "tool-result": {
          const startedAt = toolStartedAt.get(chunk.payload.toolCallId);
          const isError = chunk.payload.isError === true;

          stream.send("tool-result", {
            id: chunk.payload.toolCallId,
            output: chunk.payload.result,
            durationMilliseconds:
              startedAt === undefined ? 0 : Date.now() - startedAt,
            status: isError ? "error" : "success",
            errorMessage: isError
              ? readToolErrorMessage(chunk.payload.result)
              : undefined,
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

    // Persist the usage line before `done` so /stats can read it immediately.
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

export function registerChatStreamRoutes(app: Express): void {
  app.post(`${apiPrefix}/chats/:chatId/stream`, (request, response) => {
    void handleChatStream(request, response).catch((error: unknown) => {
      // Last resort: the response is already an SSE stream here.
      console.error("Chat stream route crashed", error);
      response.end();
    });
  });
}
