import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

function hasErrorCode(error: unknown, code: string): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  return (error as { code?: unknown }).code === code;
}

export async function readJsonFile<TValue>(
  filePath: string,
  fallback: TValue,
): Promise<TValue> {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content) as TValue;
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return fallback;
    }

    throw error;
  }
}

// Atomic write: write to a temporary file first, then rename over the target.
export async function writeJsonFile(
  filePath: string,
  value: unknown,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });

  const temporaryFile = `${filePath}.${randomUUID()}.temporaryFile`;

  try {
    await writeFile(
      temporaryFile,
      `${JSON.stringify(value, null, 2)}\n`,
      "utf8",
    );
    await rename(temporaryFile, filePath);
  } catch (error) {
    await rm(temporaryFile, { force: true });
    throw error;
  }
}
