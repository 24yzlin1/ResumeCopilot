import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

import type { ProfileFileRecord } from "../../../shared/profile.js";
import { readProfileFiles } from "../../profile-file-store.js";
import { resolveDataDir } from "../../resolve-data-dir.js";

const defaultMaxCharacters = 4000;

// File records store POSIX-style paths relative to data/. Resolve them and make
// sure the result stays inside data/ so a bad record can never read elsewhere.
export function resolveDataRelativePath(relativePath: string): string {
  const dataDir = resolve(resolveDataDir());
  const resolvedPath = resolve(dataDir, relativePath);

  if (
    resolvedPath !== dataDir &&
    !resolvedPath.startsWith(`${dataDir}${sep}`)
  ) {
    throw new Error("file path escapes the data directory");
  }

  return resolvedPath;
}

export interface ResumeSource {
  file: ProfileFileRecord;
  text: string;
  truncated: boolean;
}

export interface ReadResumeSourceOptions {
  fileId?: string;
  maxCharacters?: number;
}

// Returns the extracted text of the requested upload, or the newest upload that
// still has a text copy. Original binaries are never read here.
export async function readResumeSource(
  profileId: string,
  options: ReadResumeSourceOptions = {},
): Promise<ResumeSource | undefined> {
  const files = (await readProfileFiles(profileId)).filter(
    (file) => file.direction === "user" && file.textRelativePath !== undefined,
  );
  const file =
    options.fileId === undefined
      ? files[0]
      : files.find((item) => item.id === options.fileId);

  if (file === undefined || file.textRelativePath === undefined) {
    return undefined;
  }

  const fullText = await readFile(
    resolveDataRelativePath(file.textRelativePath),
    "utf8",
  );
  const maxCharacters = Math.max(
    200,
    options.maxCharacters ?? defaultMaxCharacters,
  );
  const text = fullText.trim();

  return {
    file,
    text: text.slice(0, maxCharacters),
    truncated: text.length > maxCharacters,
  };
}
