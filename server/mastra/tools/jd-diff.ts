import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { ensureCurrentProfile } from "../../profile-store.js";
import { readResumeSource } from "./resume-source.js";

const maxKeywords = 15;
const latinPattern = /[A-Za-z][A-Za-z0-9+#.-]{1,}/g;
const cjkPattern = /[\u4e00-\u9fa5]{2,}/g;

// Function words that show up in every JD and would drown the real gaps.
const stopPhrases = new Set([
  "我们",
  "你们",
  "以及",
  "进行",
  "负责",
  "相关",
  "工作",
  "要求",
  "能力",
  "岗位",
  "职位",
  "公司",
  "团队",
  "优先",
  "熟悉",
  "了解",
  "具备",
  "良好",
  "以上",
  "具有",
  "能够",
  "根据",
  "通过",
  "需要",
]);

function collectLatinKeywords(text: string): string[] {
  return (text.match(latinPattern) ?? []).map((token) => token.toLowerCase());
}

function collectCjkKeywords(text: string): string[] {
  const keywords: string[] = [];

  for (const run of text.match(cjkPattern) ?? []) {
    for (let start = 0; start + 2 <= run.length; start += 1) {
      keywords.push(run.slice(start, start + 2));
    }
  }

  return keywords;
}

function countKeywords(text: string): Map<string, number> {
  const counts = new Map<string, number>();

  for (const keyword of [
    ...collectLatinKeywords(text),
    ...collectCjkKeywords(text),
  ]) {
    if (stopPhrases.has(keyword)) {
      continue;
    }

    counts.set(keyword, (counts.get(keyword) ?? 0) + 1);
  }

  return counts;
}

export const jdDiffTool = createTool({
  id: "jd_diff",
  description:
    "把岗位描述与最新简历原文做关键词比对，返回岗位要求里简历已体现和被遗漏的要点。只做词面比对，不评价候选人水平。",
  inputSchema: z.object({
    jobDescription: z.string().min(20),
  }),
  outputSchema: z.object({
    foundResume: z.boolean(),
    matched: z.array(z.string()),
    missing: z.array(z.string()),
  }),
  execute: async ({ jobDescription }) => {
    const profile = await ensureCurrentProfile();
    const source = await readResumeSource(profile.id, { maxCharacters: 8000 });

    if (source === undefined) {
      return { foundResume: false, matched: [], missing: [] };
    }

    const resumeText = source.text.toLowerCase();
    const jobKeywords = [...countKeywords(jobDescription).entries()]
      .sort((left, right) => right[1] - left[1])
      .map(([keyword]) => keyword);
    const matched: string[] = [];
    const missing: string[] = [];

    for (const keyword of jobKeywords) {
      if (resumeText.includes(keyword)) {
        matched.push(keyword);
      } else {
        missing.push(keyword);
      }

      if (matched.length >= maxKeywords && missing.length >= maxKeywords) {
        break;
      }
    }

    return {
      foundResume: true,
      matched: matched.slice(0, maxKeywords),
      missing: missing.slice(0, maxKeywords),
    };
  },
});
