import { z } from "zod";

// Interview contracts shared by the server and web client.
const nonemptyText = z.string().trim().min(1);
const scoreValue = z.number().min(0).max(100);

export const runStatusSchema = z.enum([
  "idle",
  "running",
  "scoring",
  "done",
  "aborted",
]);
export const interviewScoreSchema = z.object({
  logic: scoreValue,
  expression: scoreValue,
  roleMatch: scoreValue,
  star: scoreValue,
});
export const interviewStepStatusSchema = z.enum([
  "pending",
  "asked",
  "scoring",
  "scored",
]);
export const interviewQuestionSchema = z.object({
  topic: nonemptyText,
  question: nonemptyText,
});
export const interviewEvaluationSchema = z.object({
  scores: interviewScoreSchema,
  comment: nonemptyText,
});
export const interviewStepSchema = z.object({
  id: nonemptyText,
  index: z.number().int().nonnegative(),
  topic: z.string(),
  question: z.string(),
  transcript: z.string().optional(),
  status: interviewStepStatusSchema,
  scores: interviewScoreSchema.optional(),
  comment: z.string().optional(),
  memoryLabels: z.array(z.string()).optional(),
});
export const interviewSummarySchema = z.object({
  averageScore: scoreValue,
  scores: interviewScoreSchema,
  weaknesses: z.array(nonemptyText),
});
export const interviewRecordSchema = z.object({
  id: nonemptyText,
  profileId: nonemptyText,
  targetRole: nonemptyText,
  status: runStatusSchema,
  totalQuestions: z.number().int().min(1).max(50),
  currentQuestionIndex: z.number().int().nonnegative(),
  steps: z.array(interviewStepSchema),
  summary: interviewSummarySchema.optional(),
  difficulty: z.string().optional(),
  jobDescription: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export const interviewRecommendationSchema = z.object({
  targetRole: nonemptyText.max(200),
  totalQuestions: z.number().int().min(1).max(50),
  difficulty: z.enum(["简单", "中等", "困难"]),
  jobDescription: nonemptyText.max(20000),
});
export const createInterviewInputSchema = z.object({
  targetRole: nonemptyText.max(200),
  totalQuestions: z.number().int().min(1).max(50).optional(),
  difficulty: z.string().trim().max(200).optional(),
  jobDescription: z.string().trim().max(20000).optional(),
});
export const interviewAnswerInputSchema = z.object({
  answer: nonemptyText.max(20000),
  questionId: nonemptyText.optional(),
});

export type RunStatus = z.infer<typeof runStatusSchema>;
export type InterviewScore = z.infer<typeof interviewScoreSchema>;
export type InterviewStepStatus = z.infer<typeof interviewStepStatusSchema>;
export type InterviewStep = z.infer<typeof interviewStepSchema>;
export type InterviewSummary = z.infer<typeof interviewSummarySchema>;
export type InterviewRecord = z.infer<typeof interviewRecordSchema>;
export type InterviewRecommendation = z.infer<
  typeof interviewRecommendationSchema
>;
export type CreateInterviewInput = z.infer<typeof createInterviewInputSchema>;
