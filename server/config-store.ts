import { rm } from "node:fs/promises";
import { join } from "node:path";

import type { RuntimeConfig } from "../shared/config.js";
import { readJsonFile, writeJsonFile } from "./json-store.js";
import { resolveDataDir } from "./resolve-data-dir.js";

export type { RuntimeConfig } from "../shared/config.js";

// .env provides defaults. Settings-page edits are stored in data/config.json as
// overrides; reset removes the overrides and falls back to .env.
export const defaultRuntimeConfig: RuntimeConfig = {
  provider: "deepseek",
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.4,
  maxSteps: 6,
  port: 4111,
  textToSpeechEnabled: true,
  speechToTextLanguage: "zh-CN",
  memoryReferenceEnabled: true,
  maskingEnabled: true,
};

function readNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim().length === 0) {
    return fallback;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
}

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }

  return value.trim().toLowerCase() === "true";
}

// Raw .env values with built-in fallbacks. Exposed to the settings page so
// input placeholders show what a cleared override falls back to.
export function readEnvironmentDefaults(): RuntimeConfig {
  return {
    provider: process.env.MODEL_PROVIDER || defaultRuntimeConfig.provider,
    baseUrl: process.env.MODEL_BASE_URL || defaultRuntimeConfig.baseUrl,
    model: process.env.MODEL_NAME || defaultRuntimeConfig.model,
    apiKey: process.env.MODEL_API_KEY || defaultRuntimeConfig.apiKey,
    temperature: readNumber(
      process.env.MODEL_TEMPERATURE,
      defaultRuntimeConfig.temperature,
    ),
    maxSteps: readNumber(
      process.env.MODEL_MAX_STEPS,
      defaultRuntimeConfig.maxSteps,
    ),
    port: readNumber(process.env.PORT, defaultRuntimeConfig.port),
    textToSpeechEnabled: readBoolean(
      process.env.TEXT_TO_SPEECH_ENABLED,
      defaultRuntimeConfig.textToSpeechEnabled,
    ),
    speechToTextLanguage:
      process.env.SPEECH_TO_TEXT_LANGUAGE ||
      defaultRuntimeConfig.speechToTextLanguage,
    memoryReferenceEnabled: readBoolean(
      process.env.MEMORY_REFERENCE_ENABLED,
      defaultRuntimeConfig.memoryReferenceEnabled,
    ),
    maskingEnabled: readBoolean(
      process.env.MASKING_ENABLED,
      defaultRuntimeConfig.maskingEnabled,
    ),
  };
}

export function resolveConfigPath(): string {
  return join(resolveDataDir(), "config.json");
}

export async function readRuntimeConfig(): Promise<RuntimeConfig> {
  const overrides = await readJsonFile<Partial<RuntimeConfig>>(
    resolveConfigPath(),
    {},
  );

  return { ...readEnvironmentDefaults(), ...overrides };
}

export async function writeRuntimeConfig(
  update: Partial<RuntimeConfig>,
): Promise<RuntimeConfig> {
  const overrides = await readJsonFile<Partial<RuntimeConfig>>(
    resolveConfigPath(),
    {},
  );
  const nextOverrides = { ...overrides, ...update };

  await writeJsonFile(resolveConfigPath(), nextOverrides);
  return { ...readEnvironmentDefaults(), ...nextOverrides };
}

export async function resetRuntimeConfig(): Promise<RuntimeConfig> {
  await rm(resolveConfigPath(), { force: true });
  return readEnvironmentDefaults();
}
