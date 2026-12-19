import type { Express } from "express";
import { randomUUID } from "node:crypto";
import {
  createInterviewInputSchema,
  interviewAnswerInputSchema,
  interviewEvaluationSchema,
  interviewQuestionSchema,
  interviewRecommendationSchema,
  interviewSummarySchema,
  type InterviewRecommendation,
  type InterviewRecord,
  type InterviewStep,
} from "../../shared/interview.js";
import { ResponseCode } from "../../shared/response.js";
import { ApiError } from "../api-error.js";
import { readInterviews, saveInterview } from "../interview-store.js";
import { readMemories } from "../memory-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendSuccess } from "../response.js";
import { mastra } from "../mastra/index.js";
import { readResumeSource } from "../mastra/tools/resume-source.js";
import type { InterviewWorkflowInput } from "../mastra/workflows/interview-workflow.js";

const apiPrefix = "/api";
const activeInterviews = new Set<string>();

async function findInterview(id: string): Promise<InterviewRecord> {
  const profile = await ensureCurrentProfile();
  const record = (await readInterviews()).find(
    (item) => item.id === id && item.profileId === profile.id,
  );
  if (!record)
    throw new ApiError(ResponseCode.NOT_FOUND, "interview not found");
  return record;
}

async function withInterviewLock<T>(
  id: string,
  action: () => Promise<T>,
): Promise<T> {
  if (activeInterviews.has(id))
    throw new ApiError(
      ResponseCode.INVALID_REQUEST,
      "interview action is already in progress",
    );
  activeInterviews.add(id);
  try {
    return await action();
  } finally {
    activeInterviews.delete(id);
  }
}

function workflowContext(record: InterviewRecord) {
  return {
    interviewId: record.id,
    targetRole: record.targetRole,
    difficulty: record.difficulty,
    jobDescription: record.jobDescription,
    transcript: record.steps.flatMap((step) =>
      step.transcript === undefined
        ? []
        : [
            {
              question: step.question,
              answer: step.transcript,
              scores: step.scores,
              comment: step.comment,
            },
          ],
    ),
  };
}

async function runEngine(input: InterviewWorkflowInput) {
  try {
    const run = await mastra.getWorkflow("interviewWorkflow").createRun();
    const result = await run.start({ inputData: input });
    if (result.status !== "success")
      throw new Error("Interview workflow failed");
    return result.result;
  } catch {
    // Never send provider errors, prompt contents or credentials to the client.
    throw new ApiError(
      ResponseCode.INTERNAL_ERROR,
      "interview model request failed",
    );
  }
}

async function generateQuestion(
  record: InterviewRecord,
  index: number,
): Promise<InterviewStep> {
  const result = await runEngine({
    ...workflowContext(record),
    action: "generate-question",
  });
  const parsed = interviewQuestionSchema.safeParse(result);
  if (!parsed.success)
    throw new ApiError(
      ResponseCode.INTERNAL_ERROR,
      "invalid generated question",
    );
  if (
    record.steps.some((step) => step.question.trim() === parsed.data.question)
  ) {
    throw new ApiError(
      ResponseCode.INTERNAL_ERROR,
      "model returned a duplicate question",
    );
  }
  return { id: randomUUID(), index, ...parsed.data, status: "asked" };
}

async function completeInterview(
  record: InterviewRecord,
): Promise<InterviewRecord> {
  const result = await runEngine({
    ...workflowContext(record),
    action: "summarize",
  });
  const parsed = interviewSummarySchema.safeParse(result.summary);
  if (!parsed.success)
    throw new ApiError(
      ResponseCode.INTERNAL_ERROR,
      "invalid interview summary",
    );
  return {
    ...record,
    status: "done",
    summary: parsed.data,
    updatedAt: new Date().toISOString(),
  };
}

async function recommendInterviewOptions(): Promise<InterviewRecommendation> {
  const profile = await ensureCurrentProfile();
  const memories = await readMemories(profile.id);
  const resume = await readResumeSource(profile.id, {
    maxCharacters: 4000,
  }).catch(() => undefined);
  const result = await runEngine({
    action: "recommend",
    interviewId: "recommendation",
    targetRole: profile.targetRole,
    profileContext: JSON.stringify({
      profile: {
        name: profile.name,
        targetRole: profile.targetRole,
        resumeVersion: profile.resumeVersion,
        customFields: profile.customFields ?? [],
      },
      memories: memories.slice(0, 20).map((memory) => ({
        label: memory.label,
        content: memory.content,
      })),
      resumeText: resume?.text ?? "",
    }),
  });
  const parsed = interviewRecommendationSchema.safeParse(result.recommendation);
  if (!parsed.success) {
    throw new ApiError(
      ResponseCode.INTERNAL_ERROR,
      "invalid interview recommendation",
    );
  }
  return parsed.data;
}

export function registerInterviewRoutes(app: Express): void {
  app.get(`${apiPrefix}/interviews`, async (_request, response) => {
    const profile = await ensureCurrentProfile();
    const interviews = (await readInterviews())
      .filter((item) => item.profileId === profile.id)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    sendSuccess(response, interviews);
  });

  app.post(`${apiPrefix}/interviews/recommend`, async (_request, response) => {
    sendSuccess(response, await recommendInterviewOptions());
  });

  app.post(`${apiPrefix}/interviews`, async (request, response) => {
    const parsed = createInterviewInputSchema.safeParse(request.body);
    if (!parsed.success)
      throw new ApiError(
        ResponseCode.INVALID_REQUEST,
        "interview body is invalid",
      );
    const profile = await ensureCurrentProfile();
    const now = new Date().toISOString();
    const record: InterviewRecord = {
      id: randomUUID(),
      profileId: profile.id,
      targetRole: parsed.data.targetRole,
      status: "running",
      totalQuestions: parsed.data.totalQuestions ?? 5,
      currentQuestionIndex: 0,
      steps: [],
      difficulty: parsed.data.difficulty,
      jobDescription: parsed.data.jobDescription,
      createdAt: now,
      updatedAt: now,
    };
    record.steps = [await generateQuestion(record, 0)];
    record.updatedAt = new Date().toISOString();
    await saveInterview(record);
    sendSuccess(response, record);
  });

  app.get(`${apiPrefix}/interviews/:interviewId`, async (request, response) => {
    sendSuccess(response, await findInterview(request.params.interviewId));
  });

  app.post(
    `${apiPrefix}/interviews/:interviewId/answers`,
    async (request, response) => {
      const parsed = interviewAnswerInputSchema.safeParse(request.body);
      if (!parsed.success)
        throw new ApiError(ResponseCode.INVALID_REQUEST, "answer is invalid");
      const record = await withInterviewLock(
        request.params.interviewId,
        async () => {
          const current = await findInterview(request.params.interviewId);
          const step = current.steps[current.currentQuestionIndex];
          if (
            current.status !== "running" ||
            !step ||
            step.status !== "asked" ||
            (parsed.data.questionId !== undefined &&
              parsed.data.questionId !== step.id)
          ) {
            throw new ApiError(
              ResponseCode.INVALID_REQUEST,
              "interview is not accepting this answer",
            );
          }
          const result = await runEngine({
            ...workflowContext(current),
            action: "score-answer",
            question: step.question,
            answer: parsed.data.answer,
          });
          const evaluation = interviewEvaluationSchema.safeParse(result);
          if (!evaluation.success)
            throw new ApiError(
              ResponseCode.INTERNAL_ERROR,
              "invalid answer evaluation",
            );
          const scored: InterviewStep = {
            ...step,
            transcript: parsed.data.answer,
            ...evaluation.data,
            status: "scored",
          };
          const updated: InterviewRecord = {
            ...current,
            steps: current.steps.map((item) =>
              item.id === step.id ? scored : item,
            ),
            updatedAt: new Date().toISOString(),
          };
          if (updated.currentQuestionIndex + 1 >= updated.totalQuestions) {
            // Commit only after all model operations succeed, so failures leave the previous question intact.
            const completed = await completeInterview(updated);
            await saveInterview(completed);
            return completed;
          }
          const nextIndex = updated.currentQuestionIndex + 1;
          const next = await generateQuestion(updated, nextIndex);
          updated.steps.push(next);
          updated.currentQuestionIndex = nextIndex;
          updated.updatedAt = new Date().toISOString();
          await saveInterview(updated);
          return updated;
        },
      );
      sendSuccess(response, record);
    },
  );

  app.post(
    `${apiPrefix}/interviews/:interviewId/end`,
    async (request, response) => {
      const record = await withInterviewLock(
        request.params.interviewId,
        async () => {
          const current = await findInterview(request.params.interviewId);
          if (current.status === "done" && current.summary !== undefined)
            return current;
          const completed = await completeInterview(current);
          await saveInterview(completed);
          return completed;
        },
      );
      sendSuccess(response, record);
    },
  );
}
