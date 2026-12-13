import type { ProfileFileRecord, ProfileRecord } from "$shared/profile";

import { endpoints } from "./endpoints";
import { request, requestMultipart } from "./rest-client";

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

export async function uploadProfileFile(
  file: File,
  resumeVersion?: string,
): Promise<ProfileFileRecord> {
  const formData = new FormData();
  const trimmedVersion = resumeVersion?.trim() ?? "";

  formData.append("file", file);

  if (trimmedVersion.length > 0) {
    formData.append("resumeVersion", trimmedVersion);
  }

  return requestMultipart<ProfileFileRecord>(
    endpoints.profileUploads(),
    formData,
  );
}
