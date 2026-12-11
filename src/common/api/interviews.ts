import type { InterviewRecord } from "$shared/interview";

import { endpoints } from "./endpoints";
import { request } from "./rest-client";

export interface CreateInterviewInput {
  targetRole: string;
  totalQuestions?: number;
  difficulty?: string;
  jobDescription?: string;
}

// TODO(owner C): align these payloads with the interview workflow.
export async function listInterviews(
  profileId: string,
): Promise<InterviewRecord[]> {
  return request<InterviewRecord[]>(endpoints.profileInterviews(profileId));
}

export async function createInterview(
  profileId: string,
  input: CreateInterviewInput,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.profileInterviews(profileId), {
    method: "POST",
    body: input,
  });
}

export async function getInterview(
  interviewId: string,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.interview(interviewId));
}

export async function resumeInterview(
  interviewId: string,
  transcript: string,
): Promise<InterviewRecord> {
  return request<InterviewRecord>(endpoints.interviewResume(interviewId), {
    method: "POST",
    body: { transcript },
  });
}
