import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { readProfileFiles } from "../../profile-file-store.js";
import { ensureCurrentProfile } from "../../profile-store.js";

const defaultLimit = 20;
const maxLimit = 50;

const fileSummarySchema = z.object({
  fileId: z.string(),
  name: z.string(),
  direction: z.enum(["user", "ai"]),
  mimeType: z.string(),
  sizeBytes: z.number(),
  createdAt: z.string(),
  resumeVersion: z.string().optional(),
  pageCount: z.number().optional(),
  chatId: z.string().optional(),
});

export const listFilesTool = createTool({
  id: "list_files",
  description:
    "列出用户档案中的历史文件，包括用户历史上传的文件和 AI 之前生成的文件，按时间从新到旧返回。用户提到「之前上传的文件」「上次生成的文件」或需要对比多份历史文件时，先调用此工具拿到 fileId，再用 read_file 读取内容。",
  inputSchema: z.object({
    direction: z.enum(["user", "ai", "all"]).optional(),
    limit: z.number().int().min(1).max(maxLimit).optional(),
  }),
  outputSchema: z.object({
    total: z.number(),
    files: z.array(fileSummarySchema),
  }),
  execute: async ({ direction = "all", limit = defaultLimit }) => {
    const profile = await ensureCurrentProfile();
    const files = await readProfileFiles(profile.id);
    const filtered =
      direction === "all"
        ? files
        : files.filter((file) => file.direction === direction);

    return {
      total: filtered.length,
      files: filtered.slice(0, limit).map((file) => ({
        fileId: file.id,
        name: file.name,
        direction: file.direction,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        createdAt: file.createdAt,
        resumeVersion: file.resumeVersion,
        pageCount: file.pageCount,
        chatId: file.chatId,
      })),
    };
  },
});
