<script lang="ts">
  import { RiArrowLeftLine, RiArrowRightLine } from "remixicon-svelte";
  import { pop } from "svelte-spa-router";
  import { Button } from "$lib/components/ui/button";
  import * as Sidebar from "$lib/components/ui/sidebar";
</script>

<header class={["flex", "h-9", "shrink-0", "items-center", "gap-1", "px-2"]}>
  <Sidebar.Trigger />
  <Button variant="ghost" size="icon" aria-label="后退" onclick={pop}>
    <RiArrowLeftLine />
  </Button>
  <Button
    variant="ghost"
    size="icon"
    aria-label="前进"
    onclick={() => window.history.forward()}
  >
    <RiArrowRightLine />
  </Button>
</header>
