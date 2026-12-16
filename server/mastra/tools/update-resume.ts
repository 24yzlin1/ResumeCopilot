import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { registerGeneratedFile } from "../../profile-file-store.js";
import { ensureCurrentProfile } from "../../profile-store.js";

const maxTitleLength = 80;

// Registers a new file in owner A's asset store so it shows up under "AI 发给
// 我的文件". The original upload is never overwritten.
export const updateResumeTool = createTool({
  id: "update_resume",
  description:
    "把改写后的简历或修改建议保存为一个新文件，出现在档案页的「AI 发给我的文件」中。不会覆盖用户上传的原文件。",
  inputSchema: z.object({
    title: z.string().min(2).max(maxTitleLength),
    content: z.string().min(20),
    chatId: z.string().optional(),
  }),
  outputSchema: z.object({
    fileId: z.string(),
    fileName: z.string(),
    sizeBytes: z.number(),
  }),
  execute: async ({ title, content, chatId }) => {
    const profile = await ensureCurrentProfile();
    const record = await registerGeneratedFile({
      profileId: profile.id,
      name: title.trim(),
      content,
      mimeType: "text/markdown",
      chatId,
    });

    return {
      fileId: record.id,
      fileName: record.name,
      sizeBytes: record.sizeBytes,
    };
  },
});
