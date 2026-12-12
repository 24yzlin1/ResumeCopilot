<script lang="ts">
  import { cn, type WithElementRef } from "$lib/utils.js";
  import type { HTMLAttributes } from "svelte/elements";

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
  bind:this={ref}
  data-slot="panel"
  class={cn(
    "bg-muted text-foreground flex flex-col gap-3 rounded-2xl p-4 text-sm",
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</div>
