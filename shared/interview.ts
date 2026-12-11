// Interview run contracts shared by the server and the web client.

export type RunStatus = "idle" | "running" | "scoring" | "done" | "aborted";

export interface InterviewScore {
  logic: number;
  expression: number;
  roleMatch: number;
  star: number;
}

export type InterviewStepStatus = "pending" | "scoring" | "scored";

export interface InterviewStep {
  id: string;
  index: number;
  topic: string;
  question: string;
  transcript?: string;
  status: InterviewStepStatus;
  scores?: InterviewScore;
  comment?: string;
  memoryLabels?: string[];
}

export interface InterviewSummary {
  averageScore: number;
  scores: InterviewScore;
  weaknesses: string[];
}

export interface InterviewRecord {
  id: string;
  profileId: string;
  targetRole: string;
  status: RunStatus;
  totalQuestions: number;
  currentQuestionIndex: number;
  steps: InterviewStep[];
  summary?: InterviewSummary;
  createdAt: string;
  updatedAt: string;
}

// TODO(owner C): treat this file as the Zod schema source of truth and extend scoring fields.
