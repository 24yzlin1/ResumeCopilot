import type { Express } from "express";

import { ResponseCode } from "../../shared/response.js";
import {
  defaultRuntimeConfig,
  readRuntimeConfig,
  writeRuntimeConfig,
  type RuntimeConfig,
} from "../config-store.js";
import { sendFailure, sendSuccess } from "../response.js";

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

    if (typeof value !== configFieldTypes[key]) {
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

  app.post(`${apiPrefix}/config/reset`, async (_request, response) => {
    const next: RuntimeConfig = { ...defaultRuntimeConfig };

    await writeRuntimeConfig(next);
    sendSuccess(response, next);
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

    const current = await readRuntimeConfig();
    const next: RuntimeConfig = { ...current, ...update };

    await writeRuntimeConfig(next);
    // A port change applies on the next server start.
    sendSuccess(response, next);
  });
}
