// Memory contracts shared by the server and the web client.

export type MemorySource = "chat" | "interview";

export interface MemoryRecord {
  id: string;
  profileId: string;
  label: string;
  content: string;
  source: MemorySource;
  createdAt: string;
}

// Written by the agent's save_memory tool (source "chat") and by the interview
// write-back path (source "interview"). GET /api/memories returns the records
// already sorted newest first, so the profile list renders them as-is.
