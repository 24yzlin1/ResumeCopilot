import { createTool } from "@mastra/core/tools";
import { z } from "zod";

const actionVerbs = [
  "主导",
  "负责",
  "搭建",
  "设计",
  "重构",
  "优化",
  "推动",
  "落地",
  "实现",
  "迁移",
  "接入",
  "上线",
  "交付",
  "维护",
  "排查",
  "提升",
  "降低",
  "缩短",
  "扩展",
  "自动化",
];

const metricPattern = /\d/;

// Gives the model a checklist and a fill-in skeleton instead of a rewritten
// sentence: the agent owns the wording, this tool only reports what is missing.
export const proposeBulletTool = createTool({
  id: "propose_bullet",
  description:
    "检查一条简历要点是否包含动作、方法与量化结果，返回缺失项和可填空的要点骨架。它不产出成稿，成稿由你根据返回结果撰写。",
  inputSchema: z.object({
    original: z.string().min(4),
    targetRole: z.string().optional(),
  }),
  outputSchema: z.object({
    hasActionVerb: z.boolean(),
    hasMetric: z.boolean(),
    isTooLong: z.boolean(),
    missingElements: z.array(z.string()),
    skeleton: z.string(),
  }),
  execute: async ({ original, targetRole }) => {
    const text = original.trim();
    const hasActionVerb = actionVerbs.some((verb) => text.startsWith(verb));
    const hasMetric = metricPattern.test(text);
    const isTooLong = text.length > 80;
    const missingElements: string[] = [];

    if (!hasActionVerb) {
      missingElements.push("开头缺少明确动作，例如「主导」「优化」「搭建」");
    }

    if (!hasMetric) {
      missingElements.push("缺少可核实的量化结果，需要用户补充数字");
    }

    if (isTooLong) {
      missingElements.push("超过一句话的长度，建议拆成两条");
    }

    const rolePrefix =
      targetRole !== undefined && targetRole.trim().length > 0
        ? `（面向${targetRole.trim()}）`
        : "";
    const skeleton = `${rolePrefix}【动作】+【对象/模块】+【方法或技术】+【结果：指标/规模，待用户填写】`;

    return {
      hasActionVerb,
      hasMetric,
      isTooLong,
      missingElements,
      skeleton,
    };
  },
});
