import type { Express } from "express";

import { isValidRuntimeConfigNumber } from "../../shared/config.js";
import { ResponseCode } from "../../shared/response.js";
import {
  readEnvironmentDefaults,
  readRuntimeConfig,
  resetRuntimeConfig,
  writeRuntimeConfig,
  type RuntimeConfig,
} from "../config-store.js";
import { sendFailure, sendSuccess } from "../response.js";
import { fetchProviderModels } from "../provider-models.js";

const apiPrefix = "/api";

const configFieldTypes: Record<
  keyof RuntimeConfig,
  "string" | "number" | "boolean"
> = {
  provider: "string",
  baseUrl: "string",
  model: "string",
  apiKey: "string",
  temperature: "number",
  maxSteps: "number",
  port: "number",
  textToSpeechEnabled: "boolean",
  speechToTextLanguage: "string",
  memoryReferenceEnabled: "boolean",
  maskingEnabled: "boolean",
};

function readConfigUpdate(body: unknown): Partial<RuntimeConfig> | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }

  const record = body as Record<string, unknown>;
  const update: Partial<RuntimeConfig> = {};

  for (const key of Object.keys(configFieldTypes) as (keyof RuntimeConfig)[]) {
    if (!(key in record)) {
      continue;
    }

    const value = record[key];

    if (
      typeof value !== configFieldTypes[key] ||
      ((key === "temperature" || key === "maxSteps" || key === "port") &&
        !isValidRuntimeConfigNumber(key, value))
    ) {
      return undefined;
    }

    (update as Record<string, unknown>)[key] = value;
  }

  return update;
}

export function registerConfigRoutes(app: Express): void {
  app.get(`${apiPrefix}/config`, async (_request, response) => {
    sendSuccess(response, await readRuntimeConfig());
  });

  // .env defaults only, used by the settings page placeholders.
  app.get(`${apiPrefix}/config/defaults`, (_request, response) => {
    sendSuccess(response, readEnvironmentDefaults());
  });

  app.put(`${apiPrefix}/config`, async (request, response) => {
    const update = readConfigUpdate(request.body);

    if (update === undefined) {
      sendFailure(
        response,
        ResponseCode.CONFIG_INVALID,
        "config body is invalid",
      );
      return;
    }

    sendSuccess(response, await writeRuntimeConfig(update));
  });

  app.post(`${apiPrefix}/config/reset`, async (_request, response) => {
    sendSuccess(response, await resetRuntimeConfig());
  });

  app.post(`${apiPrefix}/config/models`, async (request, response) => {
    sendSuccess(response, await fetchProviderModels(request.body));
  });
}
