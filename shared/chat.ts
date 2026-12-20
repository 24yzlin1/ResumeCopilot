// Chat stream contracts shared by the server and the web client.

export type ToolCallStatus = "pending" | "running" | "success" | "error";

export interface ToolCallRecord {
  id: string;
  name: string;
  input: unknown;
  output: unknown;
  status: ToolCallStatus;
  startedAt: number;
  durationMilliseconds?: number;
  errorMessage?: string;
}

export interface PendingReplyState {
  content: string;
  toolCalls: ToolCallRecord[];
  statusLine: string;
  startedAt: number;
  errorMessage?: string;
  memoryLabels?: string[];
}

// A generated file the assistant sent back in a chat message.
export interface ChatFileAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export type ChatStreamEvent =
  | { event: "text-delta"; data: { text: string } }
  | { event: "tool-call"; data: { id: string; name: string; input: unknown } }
  | {
      event: "tool-result";
      data: {
        id: string;
        output: unknown;
        durationMilliseconds: number;
        status: "success" | "error";
        errorMessage?: string;
      };
    }
  | {
      event: "memory-write";
      // Emitted as soon as a save_memory write lands, so the same round can
      // emit it more than once; count and labels are cumulative for the round
      // and the latest event always carries the full list.
      data: { count: number; labels: string[] };
    }
  | {
      event: "done";
      data: { content: string; files?: ChatFileAttachment[] };
    }
  | { event: "error"; data: { code: number; message: string } };

// Payloads are frozen: POST /api/chats/:chatId/stream emits exactly these six
// events in this order (text-delta / tool-call / tool-result / memory-write /
// done / error), and the client switches on `event`. Add fields, never rename.
// POST /api/chats/:chatId/regenerate emits the same six events: it drops the
// trailing assistant reply (with its trace / usage lines) and re-runs the loop
// from the last user message, so the chat keeps one reply per round.

// Why the agent loop stopped. `stop_condition` means stopWhen matched,
// `max_steps` means the loop ran out of budget, `aborted` means the client left.
export type ChatStopCause =
  | "stop_condition"
  | "max_steps"
  | "model_finished"
  | "aborted"
  | "error"
  | "unknown";

// Extra JSONL line written once per model round, right after the assistant
// message. It never reaches the chat list: GET /api/chats/:chatId returns
// message lines only, and /stats aggregations read this line type instead.
export interface ChatUsageLine {
  type: "usage";
  roundId: string;
  chatId: string;
  profileId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  toolCallCount: number;
  stepCount: number;
  stopCause: ChatStopCause;
  // True when the round was cut short, so token counts are a lower bound.
  partial: boolean;
  durationMilliseconds: number;
  createdAt: string;
}

// Tool calls of one round, persisted as a `trace` line right before the usage
// line. Rounds that never called a tool do not write this line.
export interface ChatTraceLine {
  type: "trace";
  roundId: string;
  chatId: string;
  toolCalls: ToolCallRecord[];
  createdAt: string;
}

// GET /api/chats/:chatId/trace returns one entry per round, oldest first.
// Messages are reconstructed from the message lines, so rounds without tool
// calls are included too.
export interface ChatTraceRound {
  roundId: string;
  createdAt: string;
  userContent: string;
  assistantContent: string;
  inputTokens: number;
  outputTokens: number;
  toolCalls: ToolCallRecord[];
}

// GET /api/chats/:chatId/stats aggregates the usage lines of one conversation.
export interface ChatStats {
  roundCount: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  toolCallCount: number;
  // Rounds that were aborted or errored; their token counts are lower bounds.
  partialRoundCount: number;
  rounds: ChatUsageLine[];
}
