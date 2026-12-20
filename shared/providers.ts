// Built-in OpenAI-compatible model providers for the settings page.
export interface BuiltInProvider {
  id: string;
  label: string;
  baseUrl: string;
  defaultModel: string;
}

export const customProviderId = "custom";

export const builtInProviders: readonly BuiltInProvider[] = [
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
  },
  {
    id: "qwen",
    label: "通义千问",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModel: "qwen-plus",
  },
  {
    id: "moonshot",
    label: "Moonshot / Kimi",
    baseUrl: "https://api.moonshot.cn/v1",
    defaultModel: "moonshot-v1-8k",
  },
  {
    id: "siliconflow",
    label: "硅基流动",
    baseUrl: "https://api.siliconflow.cn/v1",
    defaultModel: "Qwen/Qwen2.5-7B-Instruct",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
  },
];

export function findBuiltInProvider(id: string): BuiltInProvider | undefined {
  return builtInProviders.find((provider) => provider.id === id.trim());
}

export function normalizeProviderId(id: string): string {
  return findBuiltInProvider(id)?.id ?? customProviderId;
}
