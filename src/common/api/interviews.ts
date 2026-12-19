import type {
  CreateInterviewInput,
  InterviewRecommendation,
  InterviewRecord,
} from "$shared/interview";
export type {
  CreateInterviewInput,
  InterviewRecommendation,
} from "$shared/interview";

import { endpoints } from "./endpoints";
import { request } from "./rest-client";

export async function listInterviews(): Promise<InterviewRecord[]> {
  return request<InterviewRecord[]>(endpoints.interviews());
}

export async function recommendInterview(): Promise<InterviewRecommendation> {
  return request<InterviewRecommendation>(endpoints.interviewRecommend(), {
    method: "POST",
  });
}

export async function createInterview(
  input: CreateInterviewInput,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.interviews(), {
    method: "POST",
    body: input,
  });
}

export async function getInterview(
  interviewId: string,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.interview(interviewId));
}

export async function submitAnswer(
  interviewId: string,
  answer: string,
  questionId?: string,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.interviewAnswers(interviewId), {
    method: "POST",
    body: { answer, questionId },
  });
}

export async function endInterview(
  interviewId: string,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.interviewEnd(interviewId), {
    method: "POST",
  });
}
