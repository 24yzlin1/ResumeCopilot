export type SseEventName =
  | "text-delta"
  | "tool-call"
  | "tool-result"
  | "score"
  | "memory-write"
  | "done"
  | "error";

export interface SseErrorPayload {
  code: number;
  message: string;
}
