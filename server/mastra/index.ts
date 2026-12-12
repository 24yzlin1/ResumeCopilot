import { Mastra } from "@mastra/core";
import { InMemoryStore } from "@mastra/core/storage";

// In-memory framework storage: data is lost on restart, which is acceptable for
// local development. Business data stays in hand-editable JSON files under data/.
export const mastra = new Mastra({
  storage: new InMemoryStore(),
  // TODO(owner B): register the resume agent (thread = chatId, resource = profileId).
  // TODO(owner C): register the interview workflow (question generation, scoring, review).
});
