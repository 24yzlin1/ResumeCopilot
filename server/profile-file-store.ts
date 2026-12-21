import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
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

export interface RegisterUploadedFileInput {
  profileId: string;
  name: string;
  mimeType: string;
  content: Buffer;
  text: string;
  resumeVersion?: string;
  pageCount?: number;
  maskedCount?: number;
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

export async function removeProfileFiles(profileId: string): Promise<void> {
  const files = await readJsonFile<ProfileFileRecord[]>(filesFilePath(), []);
  const removed = files.filter((file) => file.profileId === profileId);

  if (removed.length === 0) {
    return;
  }

  await Promise.all(
    removed.flatMap((file) => {
      const paths = [file.relativePath, file.textRelativePath].filter(
        (value): value is string =>
          value !== undefined && value.trim().length > 0,
      );

      return paths.map((relativePath) =>
        rm(join(resolveDataDir(), relativePath), { force: true }),
      );
    }),
  );

  await writeJsonFile(
    filesFilePath(),
    files.filter((file) => file.profileId !== profileId),
  );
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

// User uploads keep the original binary for download and a text copy (masked
// when enabled) for the assistant to read.
export async function registerUploadedFile(
  input: RegisterUploadedFileInput,
): Promise<ProfileFileRecord> {
  const id = randomUUID();
  const name = sanitizeFileName(input.name);
  const directory = resolveUploadsDir();
  const storedFileName = `${id}-${name}`;
  const extractedFileName = `${id}-extracted.txt`;
  const existing = await readJsonFile<ProfileFileRecord[]>(filesFilePath(), []);

  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, storedFileName), input.content);
  await writeFile(join(directory, extractedFileName), input.text, "utf8");

  const record: ProfileFileRecord = {
    id,
    profileId: input.profileId,
    direction: "user",
    name,
    mimeType:
      input.mimeType.trim().length > 0
        ? input.mimeType
        : "application/octet-stream",
    sizeBytes: input.content.length,
    relativePath: `uploads/${storedFileName}`,
    textRelativePath: `uploads/${extractedFileName}`,
    resumeVersion: input.resumeVersion,
    pageCount: input.pageCount,
    maskedCount: input.maskedCount,
    createdAt: new Date().toISOString(),
  };

  await writeJsonFile(filesFilePath(), [record, ...existing]);
  return record;
}
