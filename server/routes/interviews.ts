import type { Express } from "express";
import { randomUUID } from "node:crypto";

import type { InterviewRecord } from "../../shared/interview.js";
import { ResponseCode } from "../../shared/response.js";
import { readInterviews, writeInterviews } from "../interview-store.js";
import { ensureCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";

const apiPrefix = "/api";
const defaultTotalQuestions = 5;
const maxTotalQuestions = 50;

type CreateInterviewFields = {
  targetRole: string;
  totalQuestions: number;
  difficulty?: string;
  jobDescription?: string;
};

function readOptionalString(value: unknown): string | undefined | null {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    return null;
  }

  return value.trim();
}

function readCreateInterviewFields(
  body: unknown,
): CreateInterviewFields | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }

  const record = body as Record<string, unknown>;
  const targetRole = readOptionalString(record.targetRole);

  if (
    targetRole === undefined ||
    targetRole === null ||
    targetRole.length === 0
  ) {
    return undefined;
  }

  const totalQuestionsValue = record.totalQuestions;
  const totalQuestions =
    totalQuestionsValue === undefined
      ? defaultTotalQuestions
      : totalQuestionsValue;

  if (
    typeof totalQuestions !== "number" ||
    !Number.isInteger(totalQuestions) ||
    totalQuestions < 1 ||
    totalQuestions > maxTotalQuestions
  ) {
    return undefined;
  }

  const difficulty = readOptionalString(record.difficulty);
  const jobDescription = readOptionalString(record.jobDescription);

  if (difficulty === null || jobDescription === null) {
    return undefined;
  }

  return {
    targetRole,
    totalQuestions,
    difficulty,
    jobDescription,
  };
}

// TODO(owner C): implement question generation, structured scoring and memory write-back.
export function registerInterviewRoutes(app: Express): void {
  app.get(
    `${apiPrefix}/profiles/:profileId/interviews`,
    async (request, response) => {
      const profile = await ensureCurrentProfile();

      if (profile.id !== request.params.profileId) {
        sendFailure(
          response,
          ResponseCode.PROFILE_NOT_FOUND,
          "profile not found",
        );
        return;
      }

      const interviews = (await readInterviews())
        .filter((interview) => interview.profileId === profile.id)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

      sendSuccess(response, interviews);
    },
  );

  app.post(
    `${apiPrefix}/profiles/:profileId/interviews`,
    async (request, response) => {
      const fields = readCreateInterviewFields(request.body);

      if (fields === undefined) {
        sendFailure(
          response,
          ResponseCode.INVALID_REQUEST,
          "interview body is invalid",
        );
        return;
      }

      const profile = await ensureCurrentProfile();

      if (profile.id !== request.params.profileId) {
        sendFailure(
          response,
          ResponseCode.PROFILE_NOT_FOUND,
          "profile not found",
        );
        return;
      }

      const now = new Date().toISOString();
      const interview: InterviewRecord = {
        id: randomUUID(),
        profileId: profile.id,
        targetRole: fields.targetRole,
        status: "idle",
        totalQuestions: fields.totalQuestions,
        currentQuestionIndex: 0,
        steps: [],
        difficulty: fields.difficulty,
        jobDescription: fields.jobDescription,
        createdAt: now,
        updatedAt: now,
      };

      await writeInterviews([interview, ...(await readInterviews())]);
      sendSuccess(response, interview);
    },
  );

  app.get(`${apiPrefix}/interviews/:interviewId`, async (request, response) => {
    const interview = (await readInterviews()).find(
      (item) => item.id === request.params.interviewId,
    );

    if (interview === undefined) {
      sendFailure(response, ResponseCode.NOT_FOUND, "interview not found");
      return;
    }

    sendSuccess(response, interview);
  });

  app.post(
    `${apiPrefix}/interviews/:interviewId/answers`,
    async (request, response) => {
      const interview = (await readInterviews()).find(
        (item) => item.id === request.params.interviewId,
      );

      if (interview === undefined) {
        sendFailure(response, ResponseCode.NOT_FOUND, "interview not found");
        return;
      }

      // TODO(owner C): generate the next question, score the answer and write memory.
      sendFailure(
        response,
        ResponseCode.NOT_IMPLEMENTED,
        "interview answers are not implemented yet",
      );
    },
  );

  app.post(
    `${apiPrefix}/interviews/:interviewId/end`,
    async (request, response) => {
      const interviews = await readInterviews();
      const index = interviews.findIndex(
        (item) => item.id === request.params.interviewId,
      );

      if (index === -1) {
        sendFailure(response, ResponseCode.NOT_FOUND, "interview not found");
        return;
      }

      const current = interviews[index];

      if (current.status === "done") {
        sendSuccess(response, current);
        return;
      }

      // TODO(owner C): generate the summary and write interview memory on end.
      const updated: InterviewRecord = {
        ...current,
        status: "done",
        updatedAt: new Date().toISOString(),
      };
      const nextInterviews = [...interviews];

      nextInterviews[index] = updated;
      await writeInterviews(nextInterviews);
      sendSuccess(response, updated);
    },
  );
}
