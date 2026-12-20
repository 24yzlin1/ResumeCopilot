import type { ProviderModelsInput, RuntimeConfig } from "$shared/config";

import { endpoints } from "./endpoints";
import { request } from "./rest-client";

export async function getConfig(): Promise<RuntimeConfig> {
  return request<RuntimeConfig>(endpoints.config());
}

export async function listProviderModels(
  input: ProviderModelsInput,
): Promise<string[]> {
  return request<string[]>(endpoints.configModels(), {
    method: "POST",
    body: input,
  });
}

export async function getConfigDefaults(): Promise<RuntimeConfig> {
  return request<RuntimeConfig>(endpoints.configDefaults());
}

export async function updateConfig(
  update: Partial<RuntimeConfig>,
): Promise<RuntimeConfig> {
  return request<RuntimeConfig>(endpoints.config(), {
    method: "PUT",
    body: update,
  });
}

export async function resetConfig(): Promise<RuntimeConfig> {
  return request<RuntimeConfig>(endpoints.configReset(), {
    method: "POST",
  });
}
