// Runtime configuration contract shared by the server and the web client.

export interface ProviderModelsInput {
  provider: string;
  baseUrl: string;
  apiKey: string;
}

export interface RuntimeConfig {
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
}

// Numeric bounds enforced by both the settings form and PUT /api/config.
export const runtimeConfigBounds = {
  temperature: { min: 0, max: 2 },
  maxSteps: { min: 1 },
  port: { min: 1, max: 65535 },
} as const;

export function isValidRuntimeConfigNumber(
  key: "temperature" | "maxSteps" | "port",
  value: unknown,
): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return false;
  }

  if (key === "temperature") {
    return (
      value >= runtimeConfigBounds.temperature.min &&
      value <= runtimeConfigBounds.temperature.max
    );
  }

  if (!Number.isInteger(value)) {
    return false;
  }

  if (key === "maxSteps") {
    return value >= runtimeConfigBounds.maxSteps.min;
  }

  return (
    value >= runtimeConfigBounds.port.min &&
    value <= runtimeConfigBounds.port.max
  );
}
