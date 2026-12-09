import { join } from "node:path";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir } from "./resolve-data-dir.js";

export type RuntimeConfig = {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  maxSteps: number;
  port: number;
  textToSpeechEnabled: boolean;
  speechToTextLanguage: string;
  memoryReferenceEnabled: boolean;
  maskingEnabled: boolean;
};

// Provider, base URL, model and key have no defaults on purpose: they come from
// config.json or environment overrides, and the settings page fills them in.
export const defaultRuntimeConfig: RuntimeConfig = {
  provider: "",
  baseUrl: "",
  model: "",
  apiKey: "",
  temperature: 0.4,
  maxSteps: 6,
  port: 4111,
  textToSpeechEnabled: true,
  speechToTextLanguage: "zh-CN",
  memoryReferenceEnabled: true,
  maskingEnabled: true,
};

export function resolveConfigPath(): string {
  return join(resolveDataDir(), "config.json");
}

function applyEnvironmentOverrides(config: RuntimeConfig): RuntimeConfig {
  return {
    ...config,
    apiKey: process.env.MODEL_API_KEY || config.apiKey,
    baseUrl: process.env.MODEL_BASE_URL || config.baseUrl,
    model: process.env.MODEL_NAME || config.model,
  };
}

export async function readRuntimeConfig(): Promise<RuntimeConfig> {
  const storedConfig = await readJsonFile<Partial<RuntimeConfig>>(
    resolveConfigPath(),
    {},
  );
  return applyEnvironmentOverrides({
    ...defaultRuntimeConfig,
    ...storedConfig,
  });
}

export async function writeRuntimeConfig(config: RuntimeConfig): Promise<void> {
  await writeJsonFile(resolveConfigPath(), config);
}
