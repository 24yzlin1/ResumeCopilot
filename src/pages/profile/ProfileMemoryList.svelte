<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";

  import { resolveRequestError } from "@/common/errors";
  import { profileMemoryStore } from "@/common/stores/profileMemory.svelte";
  import * as Item from "$lib/components/ui/item";

  const memories = $derived(profileMemoryStore.memories);
  const error = $derived(profileMemoryStore.error);

  $effect(() => {
    if (error !== null) {
      toast.error(resolveRequestError(error));
    }
  });

  onMount(() => {
    void profileMemoryStore.reload();
  });

  function formatSavedAt(value: string): string {
    const savedAt = new Date(value);

    if (Number.isNaN(savedAt.getTime())) {
      return "";
    }

    return savedAt.toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
</script>

{#if memories.length > 0}
  <div class={["grid", "gap-3", "sm:grid-cols-2"]}>
    {#each memories as memory (memory.id)}
      <Item.Root
        variant="muted"
        class={[
          "flex",
          "h-44",
          "min-w-0",
          "flex-col",
          "items-stretch",
          "overflow-hidden",
        ]}
      >
        <Item.Content class={["min-w-0"]}>
          <Item.Title class={["max-w-full"]}>{memory.label}</Item.Title>
          <Item.Description class={["line-clamp-4", "whitespace-pre-wrap"]}>
            {memory.content}
          </Item.Description>
        </Item.Content>
        <Item.Description class={["mt-auto", "shrink-0", "text-xs"]}>
          {formatSavedAt(memory.createdAt)}
        </Item.Description>
      </Item.Root>
    {/each}
  </div>
{:else}
  <!-- TODO(owner B): loading state -->
{/if}
