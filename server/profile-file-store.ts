import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { ProfileFileRecord } from "../shared/profile.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir, resolveUploadsDir } from "./resolve-data-dir.js";

const filesFileName = "files.json";
const maxFileNameLength = 120;

export interface RegisterGeneratedFileInput {
  profileId: string;
  name: string;
  content: string;
  mimeType?: string;
  chatId?: string;
}

function filesFilePath(): string {
  return join(resolveDataDir(), filesFileName);
}

function sanitizeFileName(name: string): string {
  const sanitized = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .trim()
    .slice(0, maxFileNameLength);

  return sanitized.length > 0 ? sanitized : "generated.txt";
}

export async function readProfileFiles(
  profileId: string,
): Promise<ProfileFileRecord[]> {
  const files = await readJsonFile<ProfileFileRecord[]>(filesFilePath(), []);

  return files
    .filter((file) => file.profileId === profileId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

// Owner B's agent tools call this directly when the assistant produces a file.
// HTTP callers use POST /api/profile/files in routes/files.ts.
export async function registerGeneratedFile(
  input: RegisterGeneratedFileInput,
): Promise<ProfileFileRecord> {
  const id = randomUUID();
  const name = sanitizeFileName(input.name);
  const directory = resolveUploadsDir();
  const storedFileName = `${id}-${name}`;
  const existing = await readJsonFile<ProfileFileRecord[]>(filesFilePath(), []);

  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, storedFileName), input.content, "utf8");

  const record: ProfileFileRecord = {
    id,
    profileId: input.profileId,
    direction: "ai",
    name,
    mimeType:
      input.mimeType !== undefined && input.mimeType.trim().length > 0
        ? input.mimeType
        : "text/plain",
    sizeBytes: Buffer.byteLength(input.content, "utf8"),
    relativePath: `uploads/${storedFileName}`,
    chatId: input.chatId,
    createdAt: new Date().toISOString(),
  };

  await writeJsonFile(filesFilePath(), [record, ...existing]);
  return record;
}
