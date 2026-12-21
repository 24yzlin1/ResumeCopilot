import { join } from "node:path";
import { z } from "zod";
import {
  interviewRecordSchema,
  type InterviewRecord,
} from "../shared/interview.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir } from "./resolve-data-dir.js";

function interviewsFilePath(): string {
  return join(resolveDataDir(), "interviews.json");
}

export async function readInterviews(): Promise<InterviewRecord[]> {
  return z
    .array(interviewRecordSchema)
    .parse(await readJsonFile<unknown>(interviewsFilePath(), []));
}

export async function writeInterviews(
  interviews: InterviewRecord[],
): Promise<void> {
  await writeJsonFile(interviewsFilePath(), interviews);
}

// Serialize only the short read-modify-write section, not model calls.
let pendingWrite: Promise<void> = Promise.resolve();
export async function saveInterview(interview: InterviewRecord): Promise<void> {
  const operation = pendingWrite.then(async () => {
    const interviews = await readInterviews();
    const record = interviewRecordSchema.parse(interview);
    const index = interviews.findIndex((item) => item.id === record.id);
    if (index === -1) interviews.unshift(record);
    else interviews[index] = record;
    await writeInterviews(interviews);
  });
  pendingWrite = operation.catch(() => undefined);
  await operation;
}

export async function removeProfileInterviews(
  profileId: string,
): Promise<void> {
  const operation = pendingWrite.then(async () => {
    const interviews = await readInterviews();
    const remaining = interviews.filter((item) => item.profileId !== profileId);

    await writeInterviews(remaining);
  });
  pendingWrite = operation.catch(() => undefined);
  await operation;
}
