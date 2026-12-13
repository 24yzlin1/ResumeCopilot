<script lang="ts">
  import { onMount } from "svelte";
  import { RiBrainLine, RiRefreshLine } from "remixicon-svelte";

  import * as Panel from "@/common/components/panel";
  import { resolveRequestError } from "@/common/errors";
  import { profileMemoryStore } from "@/common/stores/profileMemory.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Item from "$lib/components/ui/item";
  import { Spinner } from "$lib/components/ui/spinner";

  const memories = $derived(profileMemoryStore.memories);
  const loading = $derived(profileMemoryStore.loading);
  const error = $derived(profileMemoryStore.error);

  onMount(() => {
    void profileMemoryStore.load();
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

  async function refresh(): Promise<void> {
    await profileMemoryStore.reload();
  }
</script>

<Panel.Root>
  <Panel.Header>
    <Panel.Title>AI 的记忆</Panel.Title>
    <Panel.Action>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="刷新记忆"
        title="刷新记忆"
        disabled={loading}
        onclick={() => {
          void refresh();
        }}
      >
        {#if loading}
          <Spinner class="size-3" />
        {:else}
          <RiRefreshLine />
        {/if}
      </Button>
    </Panel.Action>
  </Panel.Header>

  <Panel.Content>
    {#if error !== null}
      <div class={["flex", "flex-col", "items-start", "gap-2"]}>
        <p class={["text-muted-foreground", "text-sm"]}>
          {resolveRequestError(error)}
        </p>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onclick={() => {
            void refresh();
          }}
        >
          重试
        </Button>
      </div>
    {:else if memories.length === 0}
      <p class={["text-muted-foreground", "text-sm"]}>
        {loading
          ? "正在加载记忆…"
          : "还没有记忆。聊天里提到求职目标、时间线或长期偏好时会自动写进来。"}
      </p>
    {:else}
      <Item.Group>
        {#each memories as memory (memory.id)}
          <Item.Root variant="outline" size="sm">
            <Item.Media variant="icon">
              <RiBrainLine />
            </Item.Media>
            <Item.Content>
              <Item.Title>{memory.label}</Item.Title>
              <Item.Description class={["whitespace-pre-wrap"]}>
                {memory.content}
              </Item.Description>
            </Item.Content>
            <Item.Description class={["shrink-0", "text-xs"]}>
              {formatSavedAt(memory.createdAt)}
            </Item.Description>
          </Item.Root>
        {/each}
      </Item.Group>
    {/if}
  </Panel.Content>
</Panel.Root>
