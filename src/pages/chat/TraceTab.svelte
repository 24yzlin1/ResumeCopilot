<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";
  import type { ChatTraceRound } from "$shared/chat";
  import { RiTimeLine, RiToolsLine } from "remixicon-svelte";

  import { getChatTrace } from "@/common/api/chats";
  import { resolveRequestError } from "@/common/errors";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Empty from "$lib/components/ui/empty";
  import * as Item from "$lib/components/ui/item";
  import { Skeleton } from "$lib/components/ui/skeleton";

  import TraceList from "./TraceList.svelte";

  const { chatId }: { chatId: string } = $props();

  const skeletonRounds = [0, 1, 2];
  let rounds = $state<ChatTraceRound[]>([]);
  let loading = $state(true);

  onMount(() => {
    let active = true;
    loading = true;

    void getChatTrace(chatId)
      .then((result) => {
        if (active) {
          rounds = result;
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

  function formatTime(value: string): string {
    const createdAt = new Date(value);

    if (Number.isNaN(createdAt.getTime())) {
      return "";
    }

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
    {#each skeletonRounds as item (item)}
      <Item.Root>
        <Item.Media class={["size-8"]}>
          <Skeleton class={["size-8", "rounded-4xl"]} />
        </Item.Media>
        <Item.Content class={["min-w-0"]}>
          <Item.Title>
            <Skeleton class={["h-4", "w-56"]} />
          </Item.Title>
          <Item.Description>
            <Skeleton class={["h-3", "w-36"]} />
            <div class={["flex", "flex-col", "gap-3", "pt-2"]}>
              <Skeleton class={["h-4", "w-44"]} />
              <Skeleton class={["h-4", "w-32"]} />
              <Skeleton class={["h-4", "w-48"]} />
            </div>
          </Item.Description>
        </Item.Content>
      </Item.Root>
    {/each}
  {:else if rounds.length === 0}
    <Empty.Root class={["border-none"]}>
      <Empty.Media variant="icon">
        <RiToolsLine class="size-5" />
      </Empty.Media>
      <Empty.Title>暂无执行轨迹</Empty.Title>
      <Empty.Description>
        发送消息后，工具调用和 AI 输出会记录在这里
      </Empty.Description>
    </Empty.Root>
  {:else}
    {#each rounds as round, index (round.roundId)}
      <Item.Root>
        <Item.Media class={["size-8"]}>
          <Avatar.Root class={["rounded-lg"]}>
            <Avatar.Fallback>{index + 1}</Avatar.Fallback>
          </Avatar.Root>
        </Item.Media>
        <Item.Content class={["min-w-0"]}>
          <Item.Title class={["font-mono"]}>{round.roundId}</Item.Title>
          <Item.Description class={["flex", "flex-wrap", "gap-4", "font-mono"]}>
            {#if formatTime(round.createdAt) !== ""}
              <span class={["flex", "items-center", "gap-2"]}>
                <RiTimeLine class="size-4" />
                {formatTime(round.createdAt)}
              </span>
            {/if}
            <span class={["flex", "items-center", "gap-2"]}>
              <RiToolsLine class="size-4" />
              {round.toolCalls.length}
            </span>
          </Item.Description>
          <div class={["pt-2"]}>
            <TraceList
              toolCalls={round.toolCalls}
              userContent={round.userContent}
              assistantContent={round.assistantContent}
              inputTokens={round.inputTokens}
              outputTokens={round.outputTokens}
            />
          </div>
        </Item.Content>
      </Item.Root>
    {/each}
  {/if}
</div>
