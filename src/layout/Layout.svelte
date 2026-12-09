<script lang="ts">
  import type { Snippet } from "svelte";
  import * as Sidebar from "$lib/components/ui/sidebar";

  import ProfileSidebar from "./ProfileSidebar.svelte";
  import Topbar from "./Topbar.svelte";

  let { children }: { children?: Snippet } = $props();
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
