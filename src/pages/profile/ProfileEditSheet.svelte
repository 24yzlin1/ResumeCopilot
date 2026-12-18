<script lang="ts">
  import { RiAddLine, RiCloseLine } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import type { ProfileCustomField } from "$shared/profile";

  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Field from "$lib/components/ui/field";
  import { Input } from "$lib/components/ui/input";
  import * as Sheet from "$lib/components/ui/sheet";
  import { Spinner } from "@/lib/components/ui/spinner";

  const maxCustomFields = 20;

  interface CustomFieldDraft {
    key: string;
    label: string;
    value: string;
  }

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let name = $state("");
  let targetRole = $state("");
  let resumeVersion = $state("");
  let customFields = $state<CustomFieldDraft[]>([]);
  let saving = $state(false);

  const hasIncompleteCustomField = $derived(
    customFields.some(
      (field) =>
        (field.label.trim().length === 0) !== (field.value.trim().length === 0),
    ),
  );
  const canSave = $derived(
    name.trim().length > 0 && !saving && !hasIncompleteCustomField,
  );

  $effect(() => {
    if (!open) {
      return;
    }

    const profile = profileStore.profile;

    if (profile === null) {
      return;
    }

    name = profile.name;
    targetRole = profile.targetRole;
    resumeVersion = profile.resumeVersion;
    customFields = (profile.customFields ?? []).map((field) => ({
      key: crypto.randomUUID(),
      label: field.label,
      value: field.value,
    }));
  });

  function addCustomField(): void {
    if (saving || customFields.length >= maxCustomFields) {
      return;
    }

    customFields.push({
      key: crypto.randomUUID(),
      label: "",
      value: "",
    });
  }

  function removeCustomField(key: string): void {
    if (saving) {
      return;
    }

    customFields = customFields.filter((field) => field.key !== key);
  }

  async function save(): Promise<void> {
    const nextName = name.trim();

    if (nextName.length === 0 || saving || hasIncompleteCustomField) {
      return;
    }

    const cleanedCustomFields: ProfileCustomField[] = customFields
      .map((field) => ({
        label: field.label.trim(),
        value: field.value.trim(),
      }))
      .filter((field) => field.label.length > 0 && field.value.length > 0);

    saving = true;

    try {
      await profileStore.update({
        name: nextName,
        targetRole: targetRole.trim(),
        resumeVersion: resumeVersion.trim(),
        customFields: cleanedCustomFields,
      });
      open = false;
      toast.success("已保存");
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      saving = false;
    }
  }
</script>

<Sheet.Root bind:open>
  <Sheet.Content side="right">
    <Sheet.Header>
      <Sheet.Title>编辑档案</Sheet.Title>
      <Sheet.Description class={["sr-only"]}>
        修改用户名、目标岗位、简历版本和自定义信息
      </Sheet.Description>
    </Sheet.Header>

    <div
      class={["flex", "flex-1", "flex-col", "gap-6", "overflow-y-auto", "px-6"]}
    >
      <Field.Group>
        <Field.Field>
          <Field.Label for="profile-name">用户名</Field.Label>
          <Input id="profile-name" bind:value={name} disabled={saving} />
        </Field.Field>
        <Field.Field>
          <Field.Label for="profile-target-role">目标岗位</Field.Label>
          <Input
            id="profile-target-role"
            placeholder="例如：前端工程师"
            bind:value={targetRole}
            disabled={saving}
          />
        </Field.Field>
        <Field.Field>
          <Field.Label for="profile-resume-version">简历版本</Field.Label>
          <Input
            id="profile-resume-version"
            placeholder="例如：v3"
            bind:value={resumeVersion}
            disabled={saving}
          />
        </Field.Field>
      </Field.Group>

      <section class={["flex", "flex-col", "gap-3"]}>
        <div class={["flex", "items-center", "justify-between", "gap-2"]}>
          <h3 class={["text-sm", "font-medium"]}>自定义信息</h3>
          <Button
            variant="secondary"
            size="sm"
            disabled={saving || customFields.length >= maxCustomFields}
            onclick={addCustomField}
          >
            <RiAddLine />
            添加
          </Button>
        </div>

        {#if customFields.length === 0}
          <p class={["text-muted-foreground", "text-xs"]}>
            可添加城市、邮箱、期望薪资等，AI 会读取这些信息。
          </p>
        {/if}

        {#each customFields as field, index (field.key)}
          <div
            class={[
              "flex",
              "flex-col",
              "gap-3",
              "rounded-2xl",
              "bg-muted/50",
              "p-3",
            ]}
          >
            <Field.Group>
              <Field.Field>
                <Field.Label for={`custom-field-label-${field.key}`}>
                  名称
                </Field.Label>
                <Input
                  id={`custom-field-label-${field.key}`}
                  placeholder="例如：所在城市"
                  bind:value={field.label}
                  disabled={saving}
                />
              </Field.Field>
              <Field.Field>
                <Field.Label for={`custom-field-value-${field.key}`}>
                  内容
                </Field.Label>
                <Input
                  id={`custom-field-value-${field.key}`}
                  placeholder="例如：上海"
                  bind:value={field.value}
                  disabled={saving}
                />
              </Field.Field>
            </Field.Group>
            <div class={["flex", "items-center", "justify-end", "gap-2"]}>
              <Button
                variant="destructive"
                size="sm"
                aria-label={`移除自定义信息 ${index + 1}`}
                title="移除"
                disabled={saving}
                onclick={() => removeCustomField(field.key)}
              >
                <RiCloseLine />移除
              </Button>
            </div>
          </div>
        {/each}
      </section>
    </div>

    <Sheet.Footer>
      <Button
        class={["w-full"]}
        disabled={!canSave || saving}
        onclick={() => {
          void save();
        }}
      >
        {#if saving}
          <Spinner />
        {/if}
        保存
      </Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
