<script lang="ts">
  import { RiEditLine } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import * as Page from "@/common/components/page";
  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Tabs from "$lib/components/ui/tabs";

  import ProfileEditSheet from "./ProfileEditSheet.svelte";
  import ProfileInfo from "./ProfileInfo.svelte";
  import ProfileMemoryList from "./ProfileMemoryList.svelte";

  const profile = $derived(profileStore.profile);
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

  // TODO(owner A): list files sent to and generated for the assistant.
</script>

<Page.Root>
  {#if profile !== null}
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
          <Button
            size="sm"
            onclick={() => {
              editing = true;
            }}
          >
            <RiEditLine />
            编辑
          </Button>
        {/if}
      {/snippet}
    </Page.Header>
  {/if}

  <Page.Body>
    <Page.Container>
      {#if profile !== null}
        {#if activeTab === "profile"}
          <ProfileInfo {profile} />
        {:else}
          <ProfileMemoryList />
        {/if}
      {:else}
        <!-- TODO(owner A): loading state -->
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>

<ProfileEditSheet bind:open={editing} />
