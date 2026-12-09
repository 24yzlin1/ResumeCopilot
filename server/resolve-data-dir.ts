import { join } from "node:path";

const dataDirName = "data";

// Single entry point for every writable path. The Electron userData branch is
// reserved here so the rest of the server never depends on __dirname for writes.
export function resolveDataDir(): string {
  return join(process.cwd(), dataDirName);
}

export function resolveProfilesDir(): string {
  return join(resolveDataDir(), "profiles");
}

export function resolveUploadsDir(): string {
  return join(resolveDataDir(), "uploads");
}
