<script lang="ts">
  import type { ProfileRecord } from "$shared/profile";

  import * as Panel from "@/common/components/panel";
  import * as Avatar from "$lib/components/ui/avatar";

  const { profile }: { profile: ProfileRecord } = $props();

  const avatarLetter = $derived.by(() => {
    const characters = Array.from(profile.name.trim());

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });
  const profileMeta = $derived(
    [profile.targetRole.trim(), profile.resumeVersion.trim()]
      .filter((value) => value.length > 0)
      .join(" · "),
  );
</script>

<Panel.Root>
  <Panel.Content>
    <div class={["flex", "items-center", "gap-4"]}>
      <Avatar.Root class="size-12">
        <Avatar.Fallback>{avatarLetter}</Avatar.Fallback>
      </Avatar.Root>
      <div class={["flex", "flex-col", "gap-1"]}>
        <span class={["text-base", "font-medium"]}>{profile.name}</span>
        {#if profileMeta.length > 0}
          <span class={["text-muted-foreground", "text-sm"]}>
            {profileMeta}
          </span>
        {/if}
      </div>
    </div>
  </Panel.Content>
</Panel.Root>
