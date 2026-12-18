export interface ProfileCustomField {
  label: string;
  value: string;
}

export interface ProfileRecord {
  id: string;
  name: string;
  targetRole: string;
  resumeVersion: string;
  customFields?: ProfileCustomField[];
  createdAt: string;
  updatedAt: string;
}

// "user" files are sent to the assistant; "ai" files are generated for the
// user. Both directions share one metadata store so the profile page can list
// them together.
export type ProfileFileDirection = "user" | "ai";

export interface ProfileFileRecord {
  id: string;
  profileId: string;
  direction: ProfileFileDirection;
  name: string;
  mimeType: string;
  sizeBytes: number;
  // POSIX-style path relative to the data directory, e.g. uploads/abc-file.md.
  relativePath: string;
  // Extracted text used by the assistant, e.g. uploads/abc-extracted.txt.
  textRelativePath?: string;
  resumeVersion?: string;
  pageCount?: number;
  maskedCount?: number;
  chatId?: string;
  createdAt: string;
}
