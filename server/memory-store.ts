import { randomUUID } from "node:crypto";
import { join } from "node:path";

import type { MemoryRecord, MemorySource } from "../shared/memory.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir } from "./resolve-data-dir.js";

const memoriesFileName = "memories.json";

export interface SaveMemoryInput {
  profileId: string;
  label: string;
  content: string;
  source: MemorySource;
}

function memoriesFilePath(): string {
  return join(resolveDataDir(), memoriesFileName);
}

export async function readMemories(profileId: string): Promise<MemoryRecord[]> {
  const memories = await readJsonFile<MemoryRecord[]>(memoriesFilePath(), []);

  return memories
    .filter((memory) => memory.profileId === profileId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

// Shared by owner B's save_memory tool and owner C's interview write-back path.
export async function saveMemory(
  input: SaveMemoryInput,
): Promise<MemoryRecord> {
  const memory: MemoryRecord = {
    id: randomUUID(),
    ...input,
    createdAt: new Date().toISOString(),
  };
  const existing = await readJsonFile<MemoryRecord[]>(memoriesFilePath(), []);

  await writeJsonFile(memoriesFilePath(), [memory, ...existing]);
  return memory;
}
