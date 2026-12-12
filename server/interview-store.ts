import { join } from "node:path";

import type { InterviewRecord } from "../shared/interview.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir } from "./resolve-data-dir.js";

function interviewsFilePath(): string {
  return join(resolveDataDir(), "interviews.json");
}

export async function readInterviews(): Promise<InterviewRecord[]> {
  return readJsonFile<InterviewRecord[]>(interviewsFilePath(), []);
}

export async function writeInterviews(
  interviews: InterviewRecord[],
): Promise<void> {
  await writeJsonFile(interviewsFilePath(), interviews);
}
