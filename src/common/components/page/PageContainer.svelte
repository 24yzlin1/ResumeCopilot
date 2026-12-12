<script lang="ts">
  import { cn, type WithElementRef } from "$lib/utils.js";
  import type { HTMLAttributes } from "svelte/elements";

  const maxWidthClasses = {
    "2xl": "max-w-2xl",
    "3xl": "max-w-3xl",
  } as const;

  type ContainerSize = keyof typeof maxWidthClasses;

  let {
    ref = $bindable(null),
    class: className,
    size = "2xl",
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
    size?: ContainerSize;
  } = $props();
</script>

<div
  bind:this={ref}
  data-slot="page-container"
  class={cn(
    "mx-auto flex min-h-full w-full flex-col gap-6 px-6 py-6",
    maxWidthClasses[size],
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</div>
