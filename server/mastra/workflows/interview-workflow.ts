import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

const interviewScoreSchema = z.object({
  logic: z.number(),
  expression: z.number(),
  roleMatch: z.number(),
  star: z.number(),
});

const interviewWorkflowInputSchema = z.object({
  action: z.enum(["generate-question", "score-answer", "summarize"]),
  interviewId: z.string(),
  targetRole: z.string(),
  difficulty: z.string().optional(),
  jobDescription: z.string().optional(),
  question: z.string().optional(),
  answer: z.string().optional(),
  transcript: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
      }),
    )
    .optional(),
});

const interviewWorkflowOutputSchema = z.object({
  topic: z.string().optional(),
  question: z.string().optional(),
  scores: interviewScoreSchema.optional(),
  comment: z.string().optional(),
  summary: z
    .object({
      averageScore: z.number(),
      scores: interviewScoreSchema,
      weaknesses: z.array(z.string()),
    })
    .optional(),
});

// TODO(owner C): replace this single stub step with real question generation,
// structured scoring and review. Branch by `action` or split into separate
// workflows; the schemas above are the contract with shared/interview.ts.
const interviewEngineStep = createStep({
  id: "interview-engine",
  inputSchema: interviewWorkflowInputSchema,
  outputSchema: interviewWorkflowOutputSchema,
  execute: async ({ inputData }) => {
    throw new Error(
      `interview workflow action is not implemented: ${inputData.action}`,
    );
  },
});

export const interviewWorkflow = createWorkflow({
  id: "interview-workflow",
  inputSchema: interviewWorkflowInputSchema,
  outputSchema: interviewWorkflowOutputSchema,
})
  .then(interviewEngineStep)
  .commit();
