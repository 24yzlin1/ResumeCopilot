import { Agent } from "@mastra/core/agent";
import type { OpenAICompatibleConfig } from "@mastra/core/llm";

import { readRuntimeConfig } from "../../config-store.js";

// TODO(owner B): add resume tools (read_profile, read_resume, jd_diff,
// propose_bullet, update_resume, save_memory), memory-backed threads
// (thread = chatId, resource = profileId) and prompt v1/v2/v3.
export const resumeAgent = new Agent({
  id: "resumeAgent",
  name: "简历优化助手",
  instructions:
    "你是简历优化与模拟面试助手。基于用户的求职档案、简历和记忆回答问题；需要修改简历时先说明要改哪一段；不编造用户经历。",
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
