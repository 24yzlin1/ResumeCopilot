import type { Response } from "express";

import type { SseEventName } from "../shared/sse.js";

const heartbeatIntervalMilliseconds = 15_000;

export interface SseStream {
  send<TPayload>(event: SseEventName, payload: TPayload): void;
  sendError(code: number, message: string): void;
  close(): void;
}

// Used by the chat SSE route (server/routes/chat-stream.ts, owner B).
// TODO(owner C): use this stream from the interview answers route.
export function createSseStream(response: Response): SseStream {
  response.status(200);
  response.setHeader("Content-Type", "text/event-stream");
  response.setHeader("Cache-Control", "no-cache, no-transform");
  response.setHeader("Connection", "keep-alive");
  response.setHeader("X-Accel-Buffering", "no");
  response.flushHeaders();

  let closed = false;

  function writeChunk(chunk: string): void {
    if (closed) {
      return;
    }

    response.write(chunk);
  }

  const heartbeat = setInterval(() => {
    writeChunk(": ping\n\n");
  }, heartbeatIntervalMilliseconds);

  function cleanup(): void {
    if (closed) {
      return;
    }

    closed = true;
    clearInterval(heartbeat);
  }

  response.on("close", cleanup);

  return {
    send(event, payload) {
      writeChunk(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    },
    sendError(code, message) {
      writeChunk(
        `event: error\ndata: ${JSON.stringify({ code, message })}\n\n`,
      );
    },
    close() {
      if (closed) {
        return;
      }

      cleanup();
      response.end();
    },
  };
}
