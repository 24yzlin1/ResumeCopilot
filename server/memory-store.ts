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

// A single agent round can run several save_memory calls in parallel, and each
// save is a read-modify-write of the whole file. Chain the writes so one call
// cannot overwrite memories persisted by another call that started before it.
let pendingWrite: Promise<void> = Promise.resolve();

// Shared by owner B's save_memory tool and owner C's interview write-back path.
export async function saveMemory(
  input: SaveMemoryInput,
): Promise<MemoryRecord> {
  const memory: MemoryRecord = {
    id: randomUUID(),
    ...input,
    createdAt: new Date().toISOString(),
  };
  const operation = pendingWrite.then(async () => {
    const existing = await readJsonFile<MemoryRecord[]>(memoriesFilePath(), []);

    await writeJsonFile(memoriesFilePath(), [memory, ...existing]);
  });
  pendingWrite = operation.catch(() => undefined);
  await operation;
  return memory;
}

export async function removeProfileMemories(profileId: string): Promise<void> {
  const operation = pendingWrite.then(async () => {
    const existing = await readJsonFile<MemoryRecord[]>(memoriesFilePath(), []);
    const remaining = existing.filter(
      (memory) => memory.profileId !== profileId,
    );

    await writeJsonFile(memoriesFilePath(), remaining);
  });
  pendingWrite = operation.catch(() => undefined);
  await operation;
}
