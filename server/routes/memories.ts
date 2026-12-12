import type { Express } from "express";

import { readMemories } from "../memory-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendSuccess } from "../response.js";

const apiPrefix = "/api";

export function registerMemoryRoutes(app: Express): void {
  app.get(`${apiPrefix}/memories`, async (_request, response) => {
    const profile = await ensureCurrentProfile();

    sendSuccess(response, await readMemories(profile.id));
  });
}
