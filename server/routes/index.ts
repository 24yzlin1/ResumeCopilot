import type { Express, Request, Response } from "express";

import { sendSuccess } from "../response.js";
import { registerChatStreamRoutes } from "./chat-stream.js";
import { registerChatRoutes } from "./chats.js";
import { registerConfigRoutes } from "./config.js";
import { registerFileRoutes } from "./files.js";
import { registerInterviewRoutes } from "./interviews.js";
import { registerMemoryRoutes } from "./memories.js";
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
  registerChatStreamRoutes(app);
  registerMemoryRoutes(app);
  registerProfileRoutes(app);
  registerFileRoutes(app);
  registerConfigRoutes(app);
  registerUploadRoutes(app);
  registerInterviewRoutes(app);

  // Interview engine HTTP routes live in interviews.ts (owner C).
  // TODO(owner F): walk the demo path manually and report broken interactions.
}
