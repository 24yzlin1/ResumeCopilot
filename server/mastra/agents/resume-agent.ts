import { Agent } from "@mastra/core/agent";
import type { OpenAICompatibleConfig } from "@mastra/core/llm";

import { readRuntimeConfig } from "../../config-store.js";
import { defaultResumeInstructions } from "../prompts/resume-prompt.js";
import { resumeTools } from "../tools/index.js";

// The chat route passes per-request instructions (profile + memories) through
// stream options; this static set is the fallback for direct agent calls.
// Conversation history comes from data/chats/<chatId>.jsonl (thread = chatId)
// and long-term memory from data/memories.json (resource = profileId), both
// owned by this module rather than Mastra storage.
export const resumeAgent = new Agent({
  id: "resumeAgent",
  name: "简历优化助手",
  instructions: defaultResumeInstructions,
  tools: resumeTools,
  model: async (): Promise<OpenAICompatibleConfig> => {
    const config = await readRuntimeConfig();
    const provider = config.provider.trim();
    const model = config.model.trim();
    const baseUrl = config.baseUrl.trim();
    const apiKey = config.apiKey.trim();

    return {
      providerId: provider.length > 0 ? provider : "deepseek",
      modelId: model.length > 0 ? model : "deepseek-chat",
      url: baseUrl.length > 0 ? baseUrl : undefined,
      apiKey: apiKey.length > 0 ? apiKey : undefined,
    };
  },
});
