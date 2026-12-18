import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { registerGeneratedFile } from "../../profile-file-store.js";
import { ensureCurrentProfile } from "../../profile-store.js";

const maxTitleLength = 80;
const mimeTypesByExtension: Record<string, string> = {
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".json": "application/json",
  ".csv": "text/csv",
};

function resolveGeneratedFileName(title: string): {
  name: string;
  mimeType: string;
} {
  const trimmedTitle = title.trim();
  const extensionMatch = /\.[a-zA-Z0-9]{1,8}$/.exec(trimmedTitle);
  const extension = extensionMatch?.[0].toLowerCase();
  const mimeType =
    extension === undefined ? undefined : mimeTypesByExtension[extension];

  if (mimeType === undefined) {
    return { name: `${trimmedTitle}.md`, mimeType: "text/markdown" };
  }

  return { name: trimmedTitle, mimeType };
}

// Registers a new file in owner A's asset store so it shows up under "AI 发给
// 我的文件". The original upload is never overwritten.
export const updateResumeTool = createTool({
  id: "update_resume",
  description:
    "生成一份文件并直接发送给用户，会出现在对话里的文件卡片和档案页的「AI 发给我的文件」中。用于产出改写后的简历、修改建议或用户要求的其他文本文件（支持 .md/.txt/.json/.csv），不会覆盖用户上传的原文件。",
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
    const file = resolveGeneratedFileName(title);
    const record = await registerGeneratedFile({
      profileId: profile.id,
      name: file.name,
      content,
      mimeType: file.mimeType,
      chatId,
    });

    return {
      fileId: record.id,
      fileName: record.name,
      sizeBytes: record.sizeBytes,
    };
  },
});
