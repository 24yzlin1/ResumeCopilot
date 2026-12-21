import type {
  ProfileCustomField,
  ProfileFileRecord,
  ProfileRecord,
} from "$shared/profile";

import { endpoints } from "./endpoints";
import { API_BASE_URL, request, requestMultipart } from "./rest-client";

export interface ProfileInput {
  name: string;
  targetRole?: string;
  resumeVersion?: string;
  customFields?: ProfileCustomField[];
}

export async function getCurrentProfile(): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.currentProfile());
}

export async function listProfileFiles(): Promise<ProfileFileRecord[]> {
  return request<ProfileFileRecord[]>(endpoints.profileFiles());
}

export async function updateCurrentProfile(
  input: Partial<ProfileInput>,
): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.currentProfile(), {
    method: "PUT",
    body: input,
  });
}

export async function resetCurrentProfile(): Promise<ProfileRecord> {
  return request<ProfileRecord>(endpoints.profileReset(), {
    method: "POST",
  });
}

export function profileFileDownloadUrl(fileId: string): string {
  return `${API_BASE_URL}${endpoints.profileFileDownload(fileId)}`;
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
