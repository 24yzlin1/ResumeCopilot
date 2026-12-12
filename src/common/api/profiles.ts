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
