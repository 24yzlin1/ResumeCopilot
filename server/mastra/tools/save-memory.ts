import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { saveMemory } from "../../memory-store.js";
import { ensureCurrentProfile } from "../../profile-store.js";

const maxLabelLength = 40;
const maxContentLength = 400;

// Writes into the same memories.json that GET /api/memories reads, so a memory
// saved during chat shows up on the profile page without any extra sync step.
export const saveMemoryTool = createTool({
  id: "save_memory",
  description:
    "把用户明确表达的长期事实或偏好写入记忆，例如目标岗位、求职时间线、反复强调的禁忌。只在信息可长期复用时调用，不要记录一次性的寒暄。",
  inputSchema: z.object({
    label: z.string().min(2).max(maxLabelLength),
    content: z.string().min(4).max(maxContentLength),
  }),
  outputSchema: z.object({
    id: z.string(),
    label: z.string(),
  }),
  execute: async ({ label, content }) => {
    const profile = await ensureCurrentProfile();
    const memory = await saveMemory({
      profileId: profile.id,
      label: label.trim(),
      content: content.trim(),
      source: "chat",
    });

    return { id: memory.id, label: memory.label };
  },
});
