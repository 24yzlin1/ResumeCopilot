import type { MemoryRecord } from "$shared/memory";

import { endpoints } from "./endpoints";
import { request } from "./rest-client";

export async function listMemories(): Promise<MemoryRecord[]> {
  return request<MemoryRecord[]>(endpoints.memories());
}
