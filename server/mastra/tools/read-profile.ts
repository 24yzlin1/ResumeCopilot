import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { readProfileFiles } from "../../profile-file-store.js";
import { ensureCurrentProfile } from "../../profile-store.js";

export const readProfileTool = createTool({
  id: "read_profile",
  description:
    "读取当前求职档案：姓名、目标岗位、简历版本、自定义信息，以及已上传和已生成文件的概况。只在用户明确询问档案、岗位或简历版本信息时调用；问候或闲聊不要调用。",
  inputSchema: z.object({}),
  outputSchema: z.object({
    name: z.string(),
    targetRole: z.string(),
    resumeVersion: z.string(),
    customFields: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      }),
    ),
    uploadedFileCount: z.number(),
    generatedFileCount: z.number(),
    latestResumeName: z.string().optional(),
  }),
  execute: async () => {
    const profile = await ensureCurrentProfile();
    const files = await readProfileFiles(profile.id);
    const uploads = files.filter((file) => file.direction === "user");
    const generated = files.filter((file) => file.direction === "ai");

    return {
      name: profile.name,
      targetRole: profile.targetRole,
      resumeVersion: profile.resumeVersion,
      customFields: (profile.customFields ?? []).map((field) => ({
        label: field.label,
        value: field.value,
      })),
      uploadedFileCount: uploads.length,
      generatedFileCount: generated.length,
      latestResumeName: uploads[0]?.name,
    };
  },
});
