<script lang="ts">
  import { toast } from "svelte-sonner";

  import type { ProfileRecord } from "$shared/profile";
  import UserAvatar from "@/common/components/UserAvatar.svelte";
  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { Input } from "$lib/components/ui/input";

  const { profile }: { profile: ProfileRecord } = $props();

  // svelte-ignore state_referenced_locally
  let name = $state(profile.name);
  let saving = $state(false);

  async function saveName(): Promise<void> {
    const nextName = name.trim();

    if (nextName.length === 0 || nextName === profile.name) {
      name = profile.name;
      return;
    }

    saving = true;

    try {
      const updated = await profileStore.update({ name: nextName });

      name = updated.name;
    } catch (error) {
      toast.error(resolveRequestError(error));
      name = profile.name;
    } finally {
      saving = false;
    }
  }
</script>

<div class={["flex", "items-center", "gap-3"]}>
  <UserAvatar {name} class="size-10" />
  <Input
    class="max-w-64"
    aria-label="用户名"
    bind:value={name}
    disabled={saving}
    onchange={() => {
      void saveName();
    }}
  />
</div>
