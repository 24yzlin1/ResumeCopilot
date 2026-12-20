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
