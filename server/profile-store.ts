import { randomUUID } from "node:crypto";
import { join } from "node:path";

import { generateRandomAlias } from "../shared/alias-generator.js";
import type { ProfileRecord } from "../shared/profile.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { removeProfileInterviews } from "./interview-store.js";
import { removeProfileMemories } from "./memory-store.js";
import { removeProfileFiles } from "./profile-file-store.js";
import { resolveDataDir } from "./resolve-data-dir.js";

function currentProfileFilePath(): string {
  return join(resolveDataDir(), "profile.json");
}

export async function readCurrentProfile(): Promise<ProfileRecord | undefined> {
  const profile = await readJsonFile<ProfileRecord | null>(
    currentProfileFilePath(),
    null,
  );

  return profile ?? undefined;
}

export async function writeCurrentProfile(
  profile: ProfileRecord,
): Promise<void> {
  await writeJsonFile(currentProfileFilePath(), profile);
}

export async function ensureCurrentProfile(): Promise<ProfileRecord> {
  const existing = await readCurrentProfile();

  if (existing !== undefined) {
    return existing;
  }

  const now = new Date().toISOString();
  const profile: ProfileRecord = {
    id: randomUUID(),
    name: generateRandomAlias(),
    targetRole: "",
    resumeVersion: "",
    customFields: [],
    createdAt: now,
    updatedAt: now,
  };

  await writeCurrentProfile(profile);
  return profile;
}

// Wipe everything tied to the current profile and start fresh with a new id.
export async function resetCurrentProfile(): Promise<ProfileRecord> {
  const current = await ensureCurrentProfile();

  await Promise.all([
    removeProfileInterviews(current.id),
    removeProfileMemories(current.id),
    removeProfileFiles(current.id),
  ]);

  const now = new Date().toISOString();
  const profile: ProfileRecord = {
    id: randomUUID(),
    name: generateRandomAlias(),
    targetRole: "",
    resumeVersion: "",
    customFields: [],
    createdAt: now,
    updatedAt: now,
  };

  await writeCurrentProfile(profile);
  return profile;
}
