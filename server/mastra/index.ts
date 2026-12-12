import { Mastra } from "@mastra/core";
import { InMemoryStore } from "@mastra/core/storage";

import { resumeAgent } from "./agents/resume-agent.js";
import { interviewWorkflow } from "./workflows/interview-workflow.js";

// In-memory framework storage: data is lost on restart, which is acceptable for
// local development. Business data stays in hand-editable JSON files under data/.
export const mastra = new Mastra({
  storage: new InMemoryStore(),
  agents: { resumeAgent },
  workflows: { interviewWorkflow },
});
