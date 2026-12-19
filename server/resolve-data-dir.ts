import { join } from "node:path";

const dataDirName = "data";

// Single entry point for every writable path. Development stores data under
// cwd/data; Electron sets RESUME_COPILOT_DATA_DIR to its userData directory.
export function resolveDataDir(): string {
  const override = process.env.RESUME_COPILOT_DATA_DIR?.trim();

  return override !== undefined && override.length > 0
    ? override
    : join(process.cwd(), dataDirName);
}

export function resolveUploadsDir(): string {
  return join(resolveDataDir(), "uploads");
}
