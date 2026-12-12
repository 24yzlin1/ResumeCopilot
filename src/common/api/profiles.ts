import type { ProfileRecord } from "$shared/profile";

import { endpoints } from "./endpoints";
import { request } from "./rest-client";

export interface ProfileInput {
  name: string;
  targetRole?: string;
  resumeVersion?: string;
}

export async function getCurrentProfile(): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.currentProfile());
}

export async function updateCurrentProfile(
  input: Partial<ProfileInput>,
): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.currentProfile(), {
    method: "PUT",
    body: input,
  });
}

// TODO(owner A): remove the legacy multi-profile helpers after clients move to
// the single-profile endpoints.
export async function listProfiles(): Promise<ProfileRecord[]> {
  return request<ProfileRecord[]>(endpoints.profiles());
}

export async function createProfile(
  input: ProfileInput,
): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.profiles(), {
    method: "POST",
    body: input,
  });
}

export async function getProfile(profileId: string): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.profile(profileId));
}

export async function updateProfile(
  profileId: string,
  input: Partial<ProfileInput>,
): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.profile(profileId), {
    method: "PUT",
    body: input,
  });
}
