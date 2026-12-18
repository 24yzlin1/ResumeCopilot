<script lang="ts">
  import { RiEditLine } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import * as Page from "@/common/components/page";
  import * as Panel from "@/common/components/panel";
  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import * as Tabs from "$lib/components/ui/tabs";

  import ProfileEditSheet from "./ProfileEditSheet.svelte";
  import ProfileInfo from "./ProfileInfo.svelte";
  import ProfileMemoryList from "./ProfileMemoryList.svelte";

  const skeletonSections = ["我发给 AI", "AI 发给我"];
  const skeletonFiles = [0, 1, 2];

  const profile = $derived(profileStore.profile);
  const profileLoading = $derived(
    profileStore.loading ||
      (!profileStore.loaded && profileStore.error === null),
  );
  let editing = $state(false);
  let activeTab = $state<"profile" | "memory">("profile");

  function handleTabChange(value: string): void {
    activeTab = value === "memory" ? "memory" : "profile";
  }

  $effect(() => {
    if (profileStore.error !== null) {
      toast.error(resolveRequestError(profileStore.error));
    }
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
            size="sm"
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
        <ProfileInfo {profile} />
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
