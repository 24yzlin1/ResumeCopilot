import type { Express, Request, Response } from "express";

import { sendSuccess } from "../response.js";
import { registerChatRoutes } from "./chats.js";
import { registerConfigRoutes } from "./config.js";
import { registerInterviewRoutes } from "./interviews.js";
import { registerProfileRoutes } from "./profiles.js";
import { registerUploadRoutes } from "./uploads.js";

const apiPrefix = "/api";

// Single registration point for business APIs. Route files stay in this
// directory so team members do not edit server/index.ts.
export function registerApiRoutes(app: Express): void {
  app.get(
    `${apiPrefix}/health`,
    (_request: Request, response: Response): void => {
      sendSuccess(response, { status: "ok" });
    },
  );

  registerChatRoutes(app);
  registerProfileRoutes(app);
  registerConfigRoutes(app);
  registerUploadRoutes(app);
  registerInterviewRoutes(app);

  // TODO(owner B): register the chat stream route file here.
  // TODO(owner C): register the interview engine route file here.
  // TODO(owner F): point tests/harness.mjs and sse-replay.mjs at these endpoints.
}
