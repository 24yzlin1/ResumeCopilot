import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { ensureCurrentProfile } from "../../profile-store.js";
import { readProfileFileSource } from "./resume-source.js";

export const readFileTool = createTool({
  id: "read_file",
  description:
    "按 fileId 读取用户历史文件的内容：历史上传文件返回其提取文本，AI 之前生成的文件返回其文件正文。先调用 list_files 找到要读的历史文件；不传 fileId 时默认读取最新上传的文件。文本过长会截断并标记 truncated。",
  inputSchema: z.object({
    fileId: z.string().optional(),
    maxCharacters: z.number().int().min(200).max(12000).optional(),
  }),
  outputSchema: z.object({
    found: z.boolean(),
    fileId: z.string().optional(),
    fileName: z.string().optional(),
    direction: z.enum(["user", "ai"]).optional(),
    createdAt: z.string().optional(),
    text: z.string(),
    truncated: z.boolean(),
  }),
  execute: async ({ fileId, maxCharacters }) => {
    const profile = await ensureCurrentProfile();
    const source = await readProfileFileSource(profile.id, {
      fileId,
      maxCharacters,
    });

    if (source === undefined) {
      return {
        found: false,
        text: "",
        truncated: false,
      };
    }

    return {
      found: true,
      fileId: source.file.id,
      fileName: source.file.name,
      direction: source.file.direction,
      createdAt: source.file.createdAt,
      text: source.text,
      truncated: source.truncated,
    };
  },
});
