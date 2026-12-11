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

// TODO(owner D): consume these events in the chat message stream.
// TODO(owner E): consume score / memory-write events in the interview runner.
