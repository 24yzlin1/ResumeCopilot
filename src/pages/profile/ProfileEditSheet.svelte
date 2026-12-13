<script lang="ts">
  import { toast } from "svelte-sonner";

  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Field from "$lib/components/ui/field";
  import { Input } from "$lib/components/ui/input";
  import * as Sheet from "$lib/components/ui/sheet";
  import { Spinner } from "$lib/components/ui/spinner";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let name = $state("");
  let targetRole = $state("");
  let resumeVersion = $state("");
  let saving = $state(false);

  const canSave = $derived(name.trim().length > 0 && !saving);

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
  });

  async function save(): Promise<void> {
    const nextName = name.trim();

    if (nextName.length === 0 || saving) {
      return;
    }

    saving = true;

    try {
      await profileStore.update({
        name: nextName,
        targetRole: targetRole.trim(),
        resumeVersion: resumeVersion.trim(),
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
        修改用户名、目标岗位和简历版本
      </Sheet.Description>
    </Sheet.Header>

    <div class={["flex", "flex-1", "flex-col", "overflow-y-auto", "px-6"]}>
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
    </div>

    <Sheet.Footer>
      <Button
        class={["w-full"]}
        disabled={!canSave}
        onclick={() => {
          void save();
        }}
      >
        {#if saving}
          <Spinner class="size-3" />
        {/if}
        保存
      </Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
