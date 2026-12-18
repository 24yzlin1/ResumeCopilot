import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { ensureCurrentProfile } from "../../profile-store.js";
import { readResumeSource } from "./resume-source.js";

export const readResumeTool = createTool({
  id: "read_resume",
  description:
    "读取用户已上传简历的提取文本。默认返回最新一份；需要指定历史文件时传 fileId（可先用 list_files 查找）。文本过长会截断并标记 truncated。",
  inputSchema: z.object({
    fileId: z.string().optional(),
    maxCharacters: z.number().int().min(200).max(8000).optional(),
  }),
  outputSchema: z.object({
    found: z.boolean(),
    fileName: z.string().optional(),
    resumeVersion: z.string().optional(),
    text: z.string(),
    truncated: z.boolean(),
  }),
  execute: async ({ fileId, maxCharacters }) => {
    const profile = await ensureCurrentProfile();
    const source = await readResumeSource(profile.id, {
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
      fileName: source.file.name,
      resumeVersion: source.file.resumeVersion,
      text: source.text,
      truncated: source.truncated,
    };
  },
});
