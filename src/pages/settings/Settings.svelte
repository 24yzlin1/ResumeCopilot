<script lang="ts">
  import { onMount } from "svelte";
  import {
    RiDownloadCloud2Line,
    RiRefreshLine,
    RiRestartLine,
    RiSaveLine,
  } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import {
    isValidRuntimeConfigNumber,
    type RuntimeConfig,
  } from "$shared/config";
  import {
    builtInProviders,
    customProviderId,
    findBuiltInProvider,
    normalizeProviderId,
    type BuiltInProvider,
  } from "$shared/providers";
  import {
    getConfig,
    getConfigDefaults,
    listProviderModels,
    resetConfig,
    updateConfig,
  } from "@/common/api/config";
  import * as Page from "@/common/components/page";
  import * as Panel from "@/common/components/panel";
  import { resolveRequestError } from "@/common/errors";
  import { Button } from "$lib/components/ui/button";
  import * as Field from "$lib/components/ui/field";
  import { Input } from "$lib/components/ui/input";
  import * as Select from "$lib/components/ui/select";
  import { Spinner } from "$lib/components/ui/spinner";
  import { Switch } from "$lib/components/ui/switch";

  let draft = $state<RuntimeConfig | null>(null);
  let baseline = $state<RuntimeConfig | null>(null);
  let defaults = $state<RuntimeConfig | null>(null);
  let providerModels = $state<string[]>([]);
  let loadingModels = $state(false);
  let saving = $state(false);
  let fetchRequestId = 0;

  const selectedPreset = $derived(
    draft === null ? undefined : findBuiltInProvider(draft.provider),
  );
  const apiKeyPlaceholder = $derived.by(() => {
    if (defaults === null || draft === null) {
      return "未配置";
    }

    if (defaults.apiKey.trim().length === 0) {
      return "未配置";
    }

    const usesEnvironmentKey =
      draft.provider === customProviderId ||
      normalizeProviderId(defaults.provider) === draft.provider;

    return usesEnvironmentKey ? "已由 .env 提供" : "未配置";
  });

  function normalizeConfig(config: RuntimeConfig): RuntimeConfig {
    return { ...config, provider: normalizeProviderId(config.provider) };
  }

  function applyConfig(
    config: RuntimeConfig,
    configDefaults?: RuntimeConfig,
  ): void {
    fetchRequestId += 1;
    loadingModels = false;

    const next = normalizeConfig(config);

    draft = { ...next };
    baseline = { ...next };
    providerModels = next.model.trim().length > 0 ? [next.model.trim()] : [];

    if (configDefaults !== undefined) {
      defaults = { ...configDefaults };
    }
  }

  function matchesEnvironmentDefaults(preset: BuiltInProvider): boolean {
    return (
      defaults !== null && normalizeProviderId(defaults.provider) === preset.id
    );
  }

  function handleProviderChange(value: string): void {
    if (draft === null) {
      return;
    }

    const previous = draft.provider;
    const preset = findBuiltInProvider(value);

    fetchRequestId += 1;
    loadingModels = false;

    if (preset !== undefined) {
      const envMatches = matchesEnvironmentDefaults(preset);

      draft.provider = preset.id;
      draft.baseUrl =
        envMatches && defaults?.baseUrl.trim()
          ? defaults.baseUrl.trim()
          : preset.baseUrl;
      draft.model =
        envMatches && defaults?.model.trim()
          ? defaults.model.trim()
          : preset.defaultModel;

      if (envMatches && defaults?.apiKey.trim()) {
        draft.apiKey = defaults.apiKey;
      } else if (previous !== preset.id) {
        draft.apiKey = "";
      }

      providerModels =
        draft.model.trim().length > 0 ? [draft.model.trim()] : [];
      return;
    }

    draft.provider = customProviderId;
    draft.baseUrl = defaults?.baseUrl ?? "";
    draft.model = defaults?.model ?? "";
    draft.apiKey = defaults?.apiKey ?? "";
    providerModels = draft.model.trim().length > 0 ? [draft.model.trim()] : [];
  }

  async function fetchModels(): Promise<void> {
    if (draft === null || loadingModels || selectedPreset === undefined) {
      return;
    }

    const baseUrl = draft.baseUrl.trim() || selectedPreset.baseUrl;
    const token = ++fetchRequestId;

    loadingModels = true;

    try {
      const models = await listProviderModels({
        provider: draft.provider,
        baseUrl,
        apiKey: draft.apiKey.trim(),
      });

      if (token !== fetchRequestId || draft === null) {
        return;
      }

      if (models.length === 0) {
        toast.error("未获取到模型列表");

        return;
      }

      const current = draft.model.trim();
      providerModels =
        current.length > 0 && !models.includes(current)
          ? [current, ...models]
          : models;

      if (current.length === 0) {
        draft.model = models[0] ?? "";
      }

      toast.success(`已获取 ${models.length} 个模型`);
    } catch (error) {
      if (token === fetchRequestId) {
        toast.error(resolveRequestError(error));
      }
    } finally {
      if (token === fetchRequestId) {
        loadingModels = false;
      }
    }
  }

  onMount(() => {
    void Promise.all([getConfig(), getConfigDefaults()])
      .then(([config, configDefaults]) => {
        applyConfig(config, configDefaults);
      })
      .catch((error: unknown) => toast.error(resolveRequestError(error)));
  });

  function readConfigChanges(
    next: RuntimeConfig,
    previous: RuntimeConfig,
  ): Partial<RuntimeConfig> {
    const update: Partial<RuntimeConfig> = {};

    for (const key of Object.keys(next) as (keyof RuntimeConfig)[]) {
      if (next[key] !== previous[key]) {
        (update as Record<string, unknown>)[key] = next[key];
      }
    }

    return update;
  }

  function validateDraft(config: RuntimeConfig): string | undefined {
    if (!isValidRuntimeConfigNumber("temperature", config.temperature)) {
      return "温度需在 0 到 2 之间";
    }

    if (!isValidRuntimeConfigNumber("maxSteps", config.maxSteps)) {
      return "最大步数需为不小于 1 的整数";
    }

    if (!isValidRuntimeConfigNumber("port", config.port)) {
      return "端口需为 1 到 65535 的整数";
    }

    return undefined;
  }

  async function save(): Promise<void> {
    if (draft === null || baseline === null || saving) {
      return;
    }

    const invalidMessage = validateDraft(draft);

    if (invalidMessage !== undefined) {
      toast.error(invalidMessage);
      return;
    }

    const update = readConfigChanges(draft, baseline);

    if (Object.keys(update).length === 0) {
      return;
    }

    saving = true;

    try {
      const next = await updateConfig(update);

      applyConfig(next);
      toast.success("已保存");
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      saving = false;
    }
  }

  async function reset(): Promise<void> {
    if (draft === null || saving) {
      return;
    }

    saving = true;

    try {
      const next = await resetConfig();

      applyConfig(next);
      toast.success("已重置");
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      saving = false;
    }
  }
</script>

<Page.Root>
  <Page.Header>
    {#snippet actions()}
      <Button
        variant="secondary"
        size="icon-sm"
        aria-label="重置"
        title="重置"
        disabled={draft === null || saving}
        onclick={() => {
          void reset();
        }}
      >
        <RiRestartLine />
      </Button>
      <Button
        size="sm"
        disabled={draft === null || saving}
        onclick={() => {
          void save();
        }}
      >
        <RiSaveLine />
        保存
      </Button>
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container>
      {#if draft !== null}
        <section class={["flex", "flex-col", "gap-3"]}>
          <h2 class={["text-sm", "font-medium"]}>模型</h2>
          <Panel.Root>
            <Panel.Content>
              <Field.Group>
                <Field.Field>
                  <Field.Label for="config-provider">模型供应商</Field.Label>
                  <Select.Root
                    type="single"
                    value={draft.provider}
                    onValueChange={handleProviderChange}
                  >
                    <Select.Trigger id="config-provider" class={["w-full"]}>
                      <Select.Value placeholder="选择模型供应商" />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Group>
                        {#each builtInProviders as provider (provider.id)}
                          <Select.Item
                            value={provider.id}
                            label={provider.label}
                          >
                            {provider.label}
                          </Select.Item>
                        {/each}
                        <Select.Item
                          value={customProviderId}
                          label="自定义（跟随 .env）"
                        >
                          自定义（跟随 .env）
                        </Select.Item>
                      </Select.Group>
                    </Select.Content>
                  </Select.Root>
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-base-url">接口地址</Field.Label>
                  <Input
                    id="config-base-url"
                    placeholder={defaults?.baseUrl ?? ""}
                    disabled={selectedPreset !== undefined}
                    bind:value={draft.baseUrl}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-model">模型</Field.Label>
                  {#if selectedPreset !== undefined}
                    <div class={["flex", "items-center", "gap-2"]}>
                      <Select.Root type="single" bind:value={draft.model}>
                        <Select.Trigger
                          id="config-model"
                          class={["min-w-0", "flex-1"]}
                        >
                          <Select.Value
                            placeholder={loadingModels ? "拉取中…" : "选择模型"}
                          />
                        </Select.Trigger>
                        <Select.Content>
                          <Select.Group>
                            {#each providerModels as modelId (modelId)}
                              <Select.Item value={modelId} label={modelId}>
                                {modelId}
                              </Select.Item>
                            {/each}
                          </Select.Group>
                        </Select.Content>
                      </Select.Root>
                      <Button
                        variant="secondary"
                        size="icon-sm"
                        class={["h-9", "shrink-0"]}
                        aria-label="拉取模型列表"
                        title="拉取模型列表"
                        disabled={loadingModels}
                        onclick={() => void fetchModels()}
                      >
                        {#if loadingModels}
                          <Spinner />
                        {:else}
                          <RiDownloadCloud2Line class="size-4" />
                        {/if}
                      </Button>
                    </div>
                  {:else}
                    <Input
                      id="config-model"
                      placeholder={defaults?.model ?? ""}
                      bind:value={draft.model}
                    />
                  {/if}
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-api-key">API Key</Field.Label>
                  <Input
                    id="config-api-key"
                    type="password"
                    autocomplete="off"
                    placeholder={apiKeyPlaceholder}
                    bind:value={draft.apiKey}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-temperature">温度</Field.Label>
                  <Input
                    id="config-temperature"
                    type="number"
                    step="0.1"
                    min="0"
                    max="2"
                    placeholder={defaults === null
                      ? ""
                      : String(defaults.temperature)}
                    bind:value={draft.temperature}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-max-steps">最大步数</Field.Label>
                  <Input
                    id="config-max-steps"
                    type="number"
                    step="1"
                    min="1"
                    placeholder={defaults === null
                      ? ""
                      : String(defaults.maxSteps)}
                    bind:value={draft.maxSteps}
                  />
                </Field.Field>
              </Field.Group>
            </Panel.Content>
          </Panel.Root>
        </section>

        <section class={["flex", "flex-col", "gap-3"]}>
          <h2 class={["text-sm", "font-medium"]}>语音</h2>
          <Panel.Root>
            <Panel.Content>
              <Field.Group>
                <Field.Field orientation="horizontal">
                  <Field.Label for="config-text-to-speech">
                    语音合成
                  </Field.Label>
                  <Switch
                    id="config-text-to-speech"
                    bind:checked={draft.textToSpeechEnabled}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-speech-to-text-language">
                    识别语言
                  </Field.Label>
                  <Select.Root
                    type="single"
                    bind:value={draft.speechToTextLanguage}
                  >
                    <Select.Trigger
                      id="config-speech-to-text-language"
                      class={["w-full"]}
                    >
                      <Select.Value placeholder="选择语言" />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Group>
                        <Select.Item value="zh-CN" label="中文">
                          中文
                        </Select.Item>
                        <Select.Item value="en-US" label="English">
                          English
                        </Select.Item>
                      </Select.Group>
                    </Select.Content>
                  </Select.Root>
                </Field.Field>
              </Field.Group>
            </Panel.Content>
          </Panel.Root>
        </section>

        <section class={["flex", "flex-col", "gap-3"]}>
          <h2 class={["text-sm", "font-medium"]}>隐私</h2>
          <Panel.Root>
            <Panel.Content>
              <Field.Group>
                <Field.Field orientation="horizontal">
                  <Field.Label for="config-memory-reference">
                    记忆引用
                  </Field.Label>
                  <Switch
                    id="config-memory-reference"
                    bind:checked={draft.memoryReferenceEnabled}
                  />
                </Field.Field>
                <Field.Field orientation="horizontal">
                  <Field.Label for="config-masking">敏感信息脱敏</Field.Label>
                  <Switch
                    id="config-masking"
                    bind:checked={draft.maskingEnabled}
                  />
                </Field.Field>
              </Field.Group>
            </Panel.Content>
          </Panel.Root>
        </section>

        <section class={["flex", "flex-col", "gap-3"]}>
          <h2 class={["text-sm", "font-medium"]}>服务</h2>
          <Panel.Root>
            <Panel.Content>
              <Field.Group>
                <Field.Field>
                  <Field.Label for="config-port">端口</Field.Label>
                  <Input
                    id="config-port"
                    type="number"
                    step="1"
                    min="1"
                    max="65535"
                    placeholder={defaults === null ? "" : String(defaults.port)}
                    bind:value={draft.port}
                  />
                </Field.Field>
              </Field.Group>
            </Panel.Content>
          </Panel.Root>
        </section>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>
