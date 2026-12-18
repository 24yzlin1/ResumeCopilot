<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";
  import type { ChatStats, ChatStopCause } from "$shared/chat";

  import { getChatStats } from "@/common/api/chats";
  import { resolveRequestError } from "@/common/errors";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Item from "$lib/components/ui/item";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import {
    RiBox1Line,
    RiCoinsLine,
    RiDownloadLine,
    RiChatAi2Line,
    RiTimeLine,
    RiTimerFlashLine,
    RiToolsLine,
    RiUploadLine,
  } from "remixicon-svelte";

  const { chatId }: { chatId: string } = $props();

  const skeletonItems = [0, 1, 2];
  let stats = $state<ChatStats | null>(null);
  let loading = $state(true);

  onMount(() => {
    let active = true;
    loading = true;

    void getChatStats(chatId)
      .then((result) => {
        if (active) {
          stats = result;
        }
      })
      .catch((error) => {
        if (active) {
          toast.error(resolveRequestError(error));
        }
      })
      .finally(() => {
        if (active) {
          loading = false;
        }
      });

    return () => {
      active = false;
    };
  });

  function formatDuration(ms: number): string {
    if (!Number.isFinite(ms)) return "—";
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  }

  function formatTime(value: string): string {
    const createdAt = new Date(value);
    if (Number.isNaN(createdAt.getTime())) return "";
    return createdAt.toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
</script>

<div class={["flex", "flex-col", "gap-4"]}>
  {#if loading}
    <div class={["flex", "gap-4"]}>
      {#each skeletonItems as item (item)}
        <Skeleton class={["h-44", "w-48", "rounded-2xl"]} />
      {/each}
    </div>

    {#each skeletonItems as item (item)}
      <Item.Root>
        <Item.Media class={["size-8"]}>
          <Skeleton class={["size-8", "rounded-lg"]} />
        </Item.Media>
        <Item.Content>
          <Skeleton class={["h-4", "w-56"]} />
          <Skeleton class={["h-3", "w-64"]} />
          <Skeleton class={["h-3", "w-40"]} />
        </Item.Content>
      </Item.Root>
    {/each}
  {:else if stats}
    <div class={["flex", "gap-4"]}>
      <Item.Root
        variant="muted"
        class={[
          "flex",
          "h-44",
          "w-48",
          "flex-col",
          "items-stretch",
          "overflow-hidden",
        ]}
      >
        <Item.Media class={["size-8"]}>
          <RiChatAi2Line />
        </Item.Media>
        <Item.Content>
          <Item.Title class={["h-8"]}>轮次</Item.Title>
          <Item.Description class={["text-2xl", "font-semibold", "font-mono"]}>
            {stats.roundCount}
          </Item.Description>
        </Item.Content>
      </Item.Root>
      <Item.Root
        variant="muted"
        class={[
          "flex",
          "h-44",
          "w-48",
          "flex-col",
          "items-stretch",
          "overflow-hidden",
        ]}
      >
        <Item.Media class={["size-8"]}>
          <RiToolsLine />
        </Item.Media>
        <Item.Content>
          <Item.Title class={["h-8"]}>工具调用</Item.Title>
          <Item.Description class={["text-2xl", "font-semibold", "font-mono"]}>
            {stats.toolCallCount}
          </Item.Description>
        </Item.Content>
      </Item.Root>
      <Item.Root
        variant="muted"
        class={[
          "flex",
          "h-44",
          "w-48",
          "flex-col",
          "items-stretch",
          "overflow-hidden",
        ]}
      >
        <Item.Media class={["size-8"]}>
          <RiCoinsLine />
        </Item.Media>
        <Item.Content>
          <Item.Title class={["h-8"]}>token 消耗</Item.Title>
          <Item.Description class={["text-2xl", "font-semibold", "font-mono"]}>
            {stats.totalTokens}
          </Item.Description>
          <Item.Description
            class={["flex", "gap-4", "font-semibold", "font-mono"]}
          >
            <p class={["flex", "gap-2", "items-center"]}>
              <RiUploadLine class="size-4" />
              {stats.inputTokens}
            </p>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiDownloadLine class="size-4" />
              {stats.outputTokens}
            </p>
          </Item.Description>
        </Item.Content>
      </Item.Root>
    </div>

    {#each stats.rounds as round, index (round.roundId)}
      <Item.Root>
        <Item.Media class={["size-8"]}>
          <Avatar.Root class={["rounded-lg"]}>
            <Avatar.Fallback>{index + 1}</Avatar.Fallback>
          </Avatar.Root>
        </Item.Media>
        <Item.Content>
          <Item.Title class={["font-mono"]}>{round.roundId}</Item.Title>
          <Item.Description class={["font-mono"]}>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiBox1Line class="size-4" />
              {round.model}
            </p>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiUploadLine class="size-4" />
              {round.inputTokens}
            </p>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiDownloadLine class="size-4" />
              {round.outputTokens}
            </p>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiToolsLine class="size-4" />
              {round.toolCallCount}
            </p>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiTimerFlashLine class="size-4" />
              {formatDuration(round.durationMilliseconds)}
            </p>
            <p class={["flex", "gap-2", "items-center"]}>
              <RiTimeLine class="size-4" />
              {formatTime(round.createdAt)}
            </p>
          </Item.Description>
        </Item.Content>
      </Item.Root>
    {/each}
  {/if}
</div>
