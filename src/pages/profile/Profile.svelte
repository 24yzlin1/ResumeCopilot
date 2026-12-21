<script lang="ts">
  import { onDestroy } from "svelte";
  import { RiEditLine, RiRestartLine } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import * as Page from "@/common/components/page";
  import * as Panel from "@/common/components/panel";
  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { Spinner } from "$lib/components/ui/spinner";
  import * as Tabs from "$lib/components/ui/tabs";

  import ProfileEditSheet from "./ProfileEditSheet.svelte";
  import ProfileInfo from "./ProfileInfo.svelte";
  import ProfileMemoryList from "./ProfileMemoryList.svelte";

  const skeletonSections = ["我发给 AI", "AI 发给我"];
  const skeletonFiles = [0, 1, 2];
  const resetRequiredClicks = 3;
  // Each follow-up click must land within this window or the confirmation resets.
  const resetConfirmWindowMilliseconds = 3000;
  const resetToastId = "profile-reset-confirm";

  const profile = $derived(profileStore.profile);
  const profileLoading = $derived(
    profileStore.loading ||
      (!profileStore.loaded && profileStore.error === null),
  );
  let editing = $state(false);
  let activeTab = $state<"profile" | "memory">("profile");
  let resetting = $state(false);
  let resetClicks = 0;
  let resetDeadline = 0;
  let resetTimer: ReturnType<typeof setTimeout> | undefined;

  function clearResetConfirmation(showTimeout = false): void {
    if (resetTimer !== undefined) {
      clearTimeout(resetTimer);
      resetTimer = undefined;
    }

    resetClicks = 0;
    resetDeadline = 0;

    if (showTimeout) {
      toast.info("重置确认已超时，请重新点击", { id: resetToastId });
    }
  }

  function scheduleResetTimeout(): void {
    if (resetTimer !== undefined) {
      clearTimeout(resetTimer);
    }

    resetTimer = setTimeout(() => {
      clearResetConfirmation(true);
    }, resetConfirmWindowMilliseconds);
  }

  async function resetProfile(): Promise<void> {
    if (resetting) {
      return;
    }

    resetting = true;

    try {
      await profileStore.reset();
      toast.success("用户信息已重置");
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      resetting = false;
    }
  }

  function handleResetClick(): void {
    if (profile === null || resetting) {
      return;
    }

    const now = Date.now();

    if (resetClicks > 0 && now > resetDeadline) {
      resetClicks = 0;
    }

    resetClicks += 1;
    resetDeadline = now + resetConfirmWindowMilliseconds;

    if (resetClicks >= resetRequiredClicks) {
      clearResetConfirmation();
      toast.dismiss(resetToastId);
      void resetProfile();
      return;
    }

    scheduleResetTimeout();

    toast.warning(
      `再点击 ${resetRequiredClicks - resetClicks} 次确认重置用户信息`,
      {
        id: resetToastId,
        description: `每次点击需在 ${resetConfirmWindowMilliseconds / 1000} 秒内继续`,
        duration: resetConfirmWindowMilliseconds,
      },
    );
  }

  function handleTabChange(value: string): void {
    if (resetClicks > 0) {
      clearResetConfirmation();
      toast.dismiss(resetToastId);
    }

    activeTab = value === "memory" ? "memory" : "profile";
  }

  $effect(() => {
    if (profileStore.error !== null) {
      toast.error(resolveRequestError(profileStore.error));
    }
  });

  onDestroy(() => {
    clearResetConfirmation();
  });
</script>

<Page.Root>
  <Page.Header>
    {#snippet title()}
      <Tabs.Root value={activeTab} onValueChange={handleTabChange}>
        <Tabs.List>
          <Tabs.Trigger value="profile">档案</Tabs.Trigger>
          <Tabs.Trigger value="memory">记忆</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
    {/snippet}
    {#snippet actions()}
      {#if activeTab === "profile"}
        {#if profile !== null}
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label="重置用户信息"
            title="重置用户信息"
            disabled={resetting}
            onclick={handleResetClick}
          >
            {#if resetting}
              <Spinner />
            {:else}
              <RiRestartLine class="size-4" />
            {/if}
          </Button>
          <Button
            size="sm"
            disabled={resetting}
            onclick={() => {
              editing = true;
            }}
          >
            <RiEditLine />
            编辑
          </Button>
        {:else}
          <Skeleton class={["h-8", "w-16", "rounded-full"]} />
        {/if}
      {/if}
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container>
      {#if activeTab === "memory"}
        <ProfileMemoryList />
      {:else if profile !== null}
        {#key profile.id}
          <ProfileInfo {profile} />
        {/key}
      {:else if profileLoading}
        <div class={["flex", "flex-col", "gap-6"]}>
          <Panel.Root>
            <Panel.Content>
              <div class={["flex", "items-center", "gap-4"]}>
                <Skeleton class={["size-12", "rounded-full"]} />
                <div class={["flex", "flex-col", "gap-2"]}>
                  <Skeleton class={["h-5", "w-32"]} />
                  <Skeleton class={["h-4", "w-48"]} />
                </div>
                <div class={["ml-auto", "flex", "gap-6"]}>
                  <div class={["flex", "flex-col", "gap-1.5"]}>
                    <Skeleton class={["h-3", "w-12"]} />
                    <Skeleton class={["h-4", "w-16"]} />
                  </div>
                  <div class={["flex", "flex-col", "gap-1.5"]}>
                    <Skeleton class={["h-3", "w-12"]} />
                    <Skeleton class={["h-4", "w-16"]} />
                  </div>
                </div>
              </div>
            </Panel.Content>
          </Panel.Root>

          {#each skeletonSections as section (section)}
            <section class={["flex", "flex-col", "gap-3"]}>
              <h2 class={["text-sm", "font-medium"]}>{section}</h2>
              <div class={["flex", "flex-wrap", "gap-3"]}>
                {#each skeletonFiles as item (item)}
                  <Skeleton class={["h-18", "w-64"]} />
                {/each}
              </div>
            </section>
          {/each}
        </div>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>

<ProfileEditSheet bind:open={editing} />
