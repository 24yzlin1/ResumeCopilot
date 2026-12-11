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
      data: { count: number; labels: string[] };
    }
  | { event: "done"; data: { content: string } }
  | { event: "error"; data: { code: number; message: string } };

// TODO(owner B): finalize these payloads with POST /api/chats/:chatId/stream.
