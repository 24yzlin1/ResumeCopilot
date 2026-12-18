import type { ChatStreamEvent } from "$shared/chat";
import { ResponseCode, type ResponseEnvelope } from "$shared/response";

import { endpoints } from "./endpoints";
import { API_BASE_URL, ApiError } from "./rest-client";

export interface StreamChatReplyOptions {
  chatId: string;
  message: string;
  fileIds?: string[];
  signal?: AbortSignal;
  onEvent: (event: ChatStreamEvent) => void;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

function parseSseFrame(frame: string): ChatStreamEvent | undefined {
  let eventName = "";
  const dataLines: string[] = [];

  for (const line of frame.split("\n")) {
    if (line.startsWith("event:")) {
      eventName = line.slice("event:".length).trim();
      continue;
    }

    if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).trimStart());
    }
  }

  if (eventName.length === 0 || dataLines.length === 0) {
    return undefined;
  }

  try {
    return {
      event: eventName,
      data: JSON.parse(dataLines.join("\n")),
    } as ChatStreamEvent;
  } catch {
    return undefined;
  }
}

// Server side is live in server/routes/chat-stream.ts; the six payloads are
// frozen in $shared/chat, so this parser needs no change when the backend grows.
async function requestChatStream(
  path: string,
  body: unknown,
  options: {
    signal?: AbortSignal;
    onEvent: (event: ChatStreamEvent) => void;
  },
): Promise<void> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      return;
    }

    throw new ApiError(0, ResponseCode.INTERNAL_ERROR, "网络请求失败");
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (!contentType.includes("text/event-stream")) {
    const envelope = (await response.json().catch(() => undefined)) as
      ResponseEnvelope<null> | undefined;

    throw new ApiError(
      response.status,
      envelope?.code ?? ResponseCode.INTERNAL_ERROR,
      envelope?.message ?? "stream unavailable",
    );
  }

  const reader = response.body?.getReader();

  if (reader === undefined) {
    throw new ApiError(
      response.status,
      ResponseCode.INTERNAL_ERROR,
      "stream unavailable",
    );
  }

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split("\n\n");

      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const event = parseSseFrame(frame);

        if (event !== undefined) {
          options.onEvent(event);
        }
      }
    }

    const tail = parseSseFrame(buffer);

    if (tail !== undefined) {
      options.onEvent(tail);
    }
  } catch (error) {
    if (isAbortError(error)) {
      return;
    }

    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function streamChatReply(
  options: StreamChatReplyOptions,
): Promise<void> {
  await requestChatStream(
    endpoints.chatStream(options.chatId),
    { message: options.message, fileIds: options.fileIds ?? [] },
    options,
  );
}

export interface RegenerateChatReplyOptions {
  chatId: string;
  signal?: AbortSignal;
  onEvent: (event: ChatStreamEvent) => void;
}

// POST /api/chats/:chatId/regenerate replaces the last assistant reply. Same
// six events as streamChatReply; the server drops the old reply before
// streaming, so callers should remove the trailing assistant bubble first.
// Path is built from endpoints.chat so A's endpoints.ts stays untouched.
export async function regenerateChatReply(
  options: RegenerateChatReplyOptions,
): Promise<void> {
  await requestChatStream(
    `${endpoints.chat(options.chatId)}/regenerate`,
    {},
    options,
  );
}
