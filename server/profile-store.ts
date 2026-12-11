import { join } from "node:path";

import type { ProfileRecord } from "../shared/profile.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveProfilesDir } from "./resolve-data-dir.js";

function profilesFilePath(): string {
  return join(resolveProfilesDir(), "profiles.json");
}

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
