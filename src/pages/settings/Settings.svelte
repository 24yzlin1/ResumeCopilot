<script lang="ts">
  import { onMount } from "svelte";
  import { RiRestartLine, RiSaveLine } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import type { RuntimeConfig } from "$shared/config";
  import {
    getConfig,
    getConfigDefaults,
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
  import { Switch } from "$lib/components/ui/switch";

  let draft = $state<RuntimeConfig | null>(null);
  let baseline = $state<RuntimeConfig | null>(null);
  let defaults = $state<RuntimeConfig | null>(null);
  let saving = $state(false);

  onMount(() => {
    void Promise.all([getConfig(), getConfigDefaults()])
      .then(([config, configDefaults]) => {
        draft = { ...config };
        baseline = { ...config };
        defaults = { ...configDefaults };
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

  async function save(): Promise<void> {
    if (draft === null || baseline === null || saving) {
      return;
    }

    const update = readConfigChanges(draft, baseline);

    if (Object.keys(update).length === 0) {
      return;
    }

    saving = true;

    try {
      const next = await updateConfig(update);

      draft = { ...next };
      baseline = { ...next };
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

      draft = { ...next };
      baseline = { ...next };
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
                  <Field.Label for="config-provider">提供方</Field.Label>
                  <Input
                    id="config-provider"
                    placeholder={defaults?.provider ?? ""}
                    bind:value={draft.provider}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-base-url">接口地址</Field.Label>
                  <Input
                    id="config-base-url"
                    placeholder={defaults?.baseUrl ?? ""}
                    bind:value={draft.baseUrl}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-model">模型</Field.Label>
                  <Input
                    id="config-model"
                    placeholder={defaults?.model ?? ""}
                    bind:value={draft.model}
                  />
                </Field.Field>
                <Field.Field>
                  <Field.Label for="config-api-key">API Key</Field.Label>
                  <Input
                    id="config-api-key"
                    type="password"
                    autocomplete="off"
                    placeholder={defaults !== null && defaults.apiKey.length > 0
                      ? "已由 .env 提供"
                      : "未配置"}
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
