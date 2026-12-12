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
  data-slot="panel-header"
  class={cn(
    "grid auto-rows-min items-start gap-1.5",
    "has-data-[slot=panel-action]:grid-cols-[1fr_auto]",
    "has-data-[slot=panel-description]:grid-rows-[auto_auto]",
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</div>
