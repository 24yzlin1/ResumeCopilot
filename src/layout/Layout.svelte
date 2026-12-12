<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";
  import type { Snippet } from "svelte";
  import * as Sidebar from "$lib/components/ui/sidebar";

  import { resolveRequestError } from "@/common/errors";
  import { profileStore } from "@/common/stores/profile.svelte";

  import ProfileSidebar from "./ProfileSidebar.svelte";
  import Topbar from "./Topbar.svelte";

  const { children }: { children?: Snippet } = $props();

  onMount(() => {
    void profileStore
      .load()
      .catch((error: unknown) => toast.error(resolveRequestError(error)));
  });
</script>

<Sidebar.Provider class={["flex-col", "h-svh", "min-h-0"]}>
  <Topbar />
  <div class={["flex", "flex-1", "min-h-0", "overflow-hidden"]}>
    <ProfileSidebar />
    <main class={["flex", "flex-1", "flex-col", "min-h-0", "overflow-hidden"]}>
      {@render children?.()}
    </main>
  </div>
</Sidebar.Provider>
