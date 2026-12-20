<script lang="ts">
  import { RiArrowLeftLine, RiArrowRightLine } from "remixicon-svelte";
  import { pop } from "svelte-spa-router";
  import { Button } from "$lib/components/ui/button";
  import * as Sidebar from "$lib/components/ui/sidebar";

  const isElectron =
    typeof window !== "undefined" &&
    (
      window as Window & {
        resumeCopilotDesktop?: { isElectron?: boolean };
      }
    ).resumeCopilotDesktop?.isElectron === true;
</script>

<header
  class={[
    "titlebar-drag",
    "flex",
    "h-9",
    "shrink-0",
    "items-center",
    "gap-1",
    "px-2",
  ]}
  style={isElectron ? "padding-right: 138px" : undefined}
>
  <div class={["titlebar-no-drag", "flex", "items-center", "gap-1"]}>
    <Sidebar.Trigger class={["titlebar-no-drag"]} />
    <Button
      variant="ghost"
      size="icon"
      class={["titlebar-no-drag"]}
      aria-label="后退"
      onclick={pop}
    >
      <RiArrowLeftLine />
    </Button>
    <Button
      variant="ghost"
      size="icon"
      class={["titlebar-no-drag"]}
      aria-label="前进"
      onclick={() => window.history.forward()}
    >
      <RiArrowRightLine />
    </Button>
  </div>
</header>
