<script lang="ts">
  import { RiEditLine, RiPlanetLine, RiRefreshLine } from "remixicon-svelte";

  import * as Page from "@/common/components/page";
  import * as Panel from "@/common/components/panel";
  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import * as Avatar from "$lib/components/ui/avatar";
  import { Button } from "$lib/components/ui/button";
  import * as Empty from "$lib/components/ui/empty";
  import { Spinner } from "$lib/components/ui/spinner";

  import ProfileEditSheet from "./ProfileEditSheet.svelte";

  const profile = $derived(profileStore.profile);
  const avatarLetter = $derived.by(() => {
    const characters = Array.from(profile?.name.trim() ?? "");

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });
  let editing = $state(false);
  let refreshing = $state(false);

  async function refresh(): Promise<void> {
    if (refreshing) {
      return;
    }

    refreshing = true;

    try {
      await profileStore.reload();
    } finally {
      refreshing = false;
    }
  }

  // TODO(owner A): show targetRole and resumeVersion once the edit flow settles.
  // TODO(owner A): list files sent to and generated for the assistant.
  // TODO(owner B): write and display assistant memory for the profile.
</script>

<Page.Root>
  {#if profile !== null}
    <Page.Header>
      {#snippet actions()}
        <Button
          size="sm"
          onclick={() => {
            editing = true;
          }}
        >
          <RiEditLine />
          编辑
        </Button>
      {/snippet}
    </Page.Header>
  {/if}

  <Page.Body>
    <Page.Container>
      {#if profile !== null}
        <Panel.Root>
          <Panel.Content>
            <div class={["flex", "items-center", "gap-4"]}>
              <Avatar.Root class="size-12">
                <Avatar.Fallback>{avatarLetter}</Avatar.Fallback>
              </Avatar.Root>
              <div class={["flex", "flex-col", "gap-1"]}>
                <span class={["text-base", "font-medium"]}>{profile.name}</span>
                <span class={["text-muted-foreground", "text-sm"]}>
                  {profile.targetRole.trim().length > 0
                    ? profile.targetRole
                    : "未设置目标岗位"}
                  {" · "}
                  {profile.resumeVersion.trim().length > 0
                    ? profile.resumeVersion
                    : "未设置简历版本"}
                </span>
              </div>
            </div>
          </Panel.Content>
        </Panel.Root>
      {:else if profileStore.error !== null}
        <Empty.Root>
          <Empty.Media variant="icon">
            <RiPlanetLine />
          </Empty.Media>
          <Empty.Title>档案加载失败</Empty.Title>
          <Empty.Description>
            {resolveRequestError(profileStore.error)}
          </Empty.Description>
          <Button
            variant="secondary"
            size="sm"
            disabled={refreshing}
            onclick={() => {
              void refresh();
            }}
          >
            {#if refreshing}
              <Spinner class="size-3" />
            {:else}
              <RiRefreshLine />
            {/if}
            刷新
          </Button>
        </Empty.Root>
      {:else if profileStore.loading}
        <Empty.Root>
          <Empty.Media variant="icon">
            <Spinner class="size-5" />
          </Empty.Media>
          <Empty.Title>正在加载档案</Empty.Title>
        </Empty.Root>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>

<ProfileEditSheet bind:open={editing} />
