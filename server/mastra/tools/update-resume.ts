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

// The model sometimes proposes "张三的简历.docx" or "简历.pdf". The asset store
// only accepts text payloads, so strip the unsupported extension instead of
// producing names like "张三的简历.docx.md".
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
    const baseName =
      extensionMatch === null
        ? trimmedTitle
        : trimmedTitle.slice(0, -extensionMatch[0].length).trim();
    const safeBaseName = baseName.length > 0 ? baseName : "generated-resume";

    return { name: `${safeBaseName}.md`, mimeType: "text/markdown" };
  }

  return { name: trimmedTitle, mimeType };
}

// Registers a new file in owner A's asset store so it shows up under "AI 发给
// 我的文件". The original upload is never overwritten.
export const updateResumeTool = createTool({
  id: "update_resume",
  description:
    "生成一份文件并直接发送给用户，会出现在对话里的文件卡片和档案页的「AI 发给我的文件」中，用户可直接点击卡片下载。用户要求生成、改写、导出或下载简历/文件时，必须调用本工具，不要只在聊天里输出正文。支持 .md/.txt/.json/.csv（其他后缀会按 .md 保存），不会覆盖用户上传的原文件。",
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
