import { randomUUID } from "node:crypto";
import { join } from "node:path";

import { generateRandomAlias } from "../shared/alias-generator.js";
import type { ProfileRecord } from "../shared/profile.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir, resolveProfilesDir } from "./resolve-data-dir.js";

function profilesFilePath(): string {
  return join(resolveProfilesDir(), "profiles.json");
}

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
    createdAt: now,
    updatedAt: now,
  };

  await writeCurrentProfile(profile);
  return profile;
}

// TODO(owner A): remove the legacy multi-profile store and endpoints once
// every client uses /api/profile.
export async function readProfiles(): Promise<ProfileRecord[]> {
  return readJsonFile<ProfileRecord[]>(profilesFilePath(), []);
}

export async function writeProfiles(profiles: ProfileRecord[]): Promise<void> {
  await writeJsonFile(profilesFilePath(), profiles);
}

export async function findProfile(
  profileId: string,
): Promise<ProfileRecord | undefined> {
  const profiles = await readProfiles();

  return profiles.find((profile) => profile.id === profileId);
}

// TODO(owner B): read/write profile working memory (target role, resume summary, weaknesses).
// TODO(owner C): persist interview memory writes back to the profile.
