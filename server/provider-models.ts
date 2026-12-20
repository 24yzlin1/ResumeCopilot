import type { ProviderModelsInput } from "../shared/config.js";
import { findBuiltInProvider } from "../shared/providers.js";
import { ResponseCode } from "../shared/response.js";
import { ApiError } from "./api-error.js";

const modelsTimeoutMilliseconds = 20_000;
const maxBaseUrlLength = 2_000;
const maxApiKeyLength = 500;

function failModelList(message: string): never {
  throw new ApiError(ResponseCode.MODEL_LIST_FAILED, message);
}

function readInput(body: unknown): ProviderModelsInput {
  if (typeof body !== "object" || body === null) {
    throw new ApiError(
      ResponseCode.CONFIG_INVALID,
      "model list input is invalid",
    );
  }

  const record = body as Record<string, unknown>;
  const provider =
    typeof record.provider === "string" ? record.provider.trim() : "";
  const baseUrlValue =
    typeof record.baseUrl === "string" ? record.baseUrl.trim() : "";
  const apiKey = typeof record.apiKey === "string" ? record.apiKey.trim() : "";
  const baseUrl = baseUrlValue || findBuiltInProvider(provider)?.baseUrl || "";

  if (
    baseUrl.length === 0 ||
    baseUrl.length > maxBaseUrlLength ||
    apiKey.length > maxApiKeyLength
  ) {
    throw new ApiError(
      ResponseCode.CONFIG_INVALID,
      "model list input is invalid",
    );
  }

  return { provider, baseUrl, apiKey };
}

function resolveModelsUrl(baseUrl: string): string {
  let parsed: URL;

  try {
    parsed = new URL(baseUrl);
  } catch {
    failModelList("provider base URL is invalid");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    failModelList("provider base URL must use HTTP or HTTPS");
  }

  const normalized = baseUrl
    .replace(/\/+$/, "")
    .replace(/\/chat\/completions$/i, "");

  return `${normalized}/models`;
}

function readModelId(item: unknown): string | undefined {
  if (typeof item === "string") {
    const trimmed = item.trim();

    return trimmed.length > 0 ? trimmed : undefined;
  }

  if (typeof item !== "object" || item === null) {
    return undefined;
  }

  const record = item as Record<string, unknown>;

  for (const key of ["id", "name", "model"]) {
    const candidate = record[key];

    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }

  return undefined;
}

function extractModelIds(payload: unknown): string[] {
  const items: unknown[] = [];

  if (Array.isArray(payload)) {
    items.push(...payload);
  } else if (typeof payload === "object" && payload !== null) {
    const record = payload as Record<string, unknown>;

    if (Array.isArray(record.data)) {
      items.push(...record.data);
    } else if (Array.isArray(record.models)) {
      items.push(...record.models);
    } else if (Array.isArray(record.result)) {
      items.push(...record.result);
    }
  }

  const ids = new Set<string>();

  for (const item of items) {
    const id = readModelId(item);

    if (id !== undefined) {
      ids.add(id);
    }
  }

  return [...ids].sort((left, right) => left.localeCompare(right));
}

export async function fetchProviderModels(body: unknown): Promise<string[]> {
  const input = readInput(body);
  const requestUrl = resolveModelsUrl(input.baseUrl);
  const headers: Record<string, string> = { Accept: "application/json" };

  if (input.apiKey.length > 0) {
    headers.Authorization = `Bearer ${input.apiKey}`;
  }

  let response: Response;

  try {
    response = await fetch(requestUrl, {
      headers,
      signal: AbortSignal.timeout(modelsTimeoutMilliseconds),
    });
  } catch {
    failModelList("failed to request the provider model list");
  }

  if (!response.ok) {
    failModelList(`model list request failed with status ${response.status}`);
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    failModelList("model list response is not valid JSON");
  }

  return extractModelIds(payload);
}
