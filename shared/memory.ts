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

// TODO(owner B): extend this contract when the save_memory tool and the
// profile memory list need more fields.
