import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

function isErrorWithCode(error: unknown, code: string): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  return (error as { code?: unknown }).code === code;
}

export async function readJsonlFile<T>(path: string): Promise<T[]> {
  let content: string;

  try {
    content = await readFile(path, "utf8");
  } catch (error) {
    if (isErrorWithCode(error, "ENOENT")) {
      return [];
    }

    throw error;
  }

  return content
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}

export async function appendJsonlFile<T>(
  path: string,
  value: T,
): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(value)}\n`, "utf8");
}
