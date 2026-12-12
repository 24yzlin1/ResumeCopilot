import type { Express } from "express";

import { ResponseCode } from "../../shared/response.js";
import { createSseStream } from "../sse.js";

const apiPrefix = "/api";

// TODO(owner B): replace the stub body with the resume agent loop: persist the
// user message, stream text-delta/tool-call/tool-result/memory-write/done and
// map the agent failure to an error event.
export function registerChatStreamRoutes(app: Express): void {
  app.post(`${apiPrefix}/chats/:chatId/stream`, (_request, response) => {
    const stream = createSseStream(response);

    stream.sendError(
      ResponseCode.NOT_IMPLEMENTED,
      "chat stream is not implemented yet",
    );
    stream.close();
  });
}
