<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";
  import type { ChatTraceRound } from "$shared/chat";
  import { RiTimeLine } from "remixicon-svelte";

  import { getChatTrace } from "@/common/api/chats";
  import { resolveRequestError } from "@/common/errors";
  import * as Empty from "$lib/components/ui/empty";
  import { Spinner } from "$lib/components/ui/spinner";

  import TraceList from "./TraceList.svelte";

  const { chatId }: { chatId: string } = $props();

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
    <div class={["flex", "items-center", "justify-center", "py-12"]}>
      <Spinner class={["size-5", "text-muted-foreground"]} />
    </div>
  {:else if rounds.length > 0}
    {#each rounds as round, index (round.roundId)}
      <section class={["flex", "flex-col", "gap-2"]}>
        <div
          class={[
            "flex",
            "items-center",
            "gap-2",
            "text-muted-foreground",
            "text-xs",
          ]}
        >
          <span>第 {index + 1} 轮</span>
          {#if formatTime(round.createdAt) !== ""}
            <span>· {formatTime(round.createdAt)}</span>
          {/if}
        </div>
        <TraceList toolCalls={round.toolCalls} />
      </section>
    {/each}
  {:else}
    <Empty.Root class={["border-none"]}>
      <Empty.Media variant="icon">
        <RiTimeLine />
      </Empty.Media>
      <Empty.Title>暂无执行轨迹</Empty.Title>
    </Empty.Root>
  {/if}
</div>
