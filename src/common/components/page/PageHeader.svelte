<script lang="ts">
  import { cn } from "$lib/utils.js";
  import type { Snippet } from "svelte";

  const {
    class: className,
    title,
    actions,
  }: {
    class?: string;
    title?: Snippet;
    actions?: Snippet;
  } = $props();
</script>

<header
  data-slot="page-header"
  class={cn(
    "flex h-12 shrink-0 items-center justify-between gap-2 px-6",
    className,
  )}
>
  <div
    class={[
      "flex",
      "min-w-0",
      "items-center",
      "gap-2",
      "text-sm",
      "font-medium",
    ]}
  >
    {@render title?.()}
  </div>
  {#if actions}
    <div class={["flex", "shrink-0", "items-center", "gap-2"]}>
      {@render actions()}
    </div>
  {/if}
</header>
