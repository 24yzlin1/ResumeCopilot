<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";
  import type { ChatStats, ChatStopCause } from "$shared/chat";
  import { RiBarChartLine } from "remixicon-svelte";

  import { getChatStats } from "@/common/api/chats";
  import { resolveRequestError } from "@/common/errors";
  import * as Empty from "$lib/components/ui/empty";
  import { Spinner } from "$lib/components/ui/spinner";

  const { chatId }: { chatId: string } = $props();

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

  const stopCauseLabels: Record<ChatStopCause, string> = {
    stop_condition: "正常结束",
    max_steps: "达到步数上限",
    model_finished: "模型完成",
    aborted: "已中止",
    error: "出错",
    unknown: "未知",
  };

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

  function formatNumber(value: number): string {
    return value.toLocaleString("zh-CN");
  }
</script>

<div class={["flex", "flex-col", "gap-4"]}>
  {#if loading}
    <div class={["flex", "items-center", "justify-center", "py-12"]}>
      <Spinner class={["size-5", "text-muted-foreground"]} />
    </div>
  {:else if stats === null || stats.roundCount === 0}
    <Empty.Root class={["border-none"]}>
      <Empty.Media variant="icon">
        <RiBarChartLine />
      </Empty.Media>
      <Empty.Title>暂无统计数据</Empty.Title>
    </Empty.Root>
  {:else}
    <div class={["grid", "grid-cols-2", "gap-4", "sm:grid-cols-3"]}>
      <div class={["flex", "flex-col", "gap-1"]}>
        <span class={["text-xs", "text-muted-foreground"]}>轮次</span>
        <span class={["text-2xl", "font-semibold"]}>{stats.roundCount}</span>
      </div>
      <div class={["flex", "flex-col", "gap-1"]}>
        <span class={["text-xs", "text-muted-foreground"]}>工具调用</span>
        <span class={["text-2xl", "font-semibold"]}>
          {stats.toolCallCount}
        </span>
      </div>
      <div class={["flex", "flex-col", "gap-1"]}>
        <span class={["text-xs", "text-muted-foreground"]}>总 token</span>
        <span class={["text-2xl", "font-semibold"]}>
          {formatNumber(stats.totalTokens)}
        </span>
      </div>
      <div class={["flex", "flex-col", "gap-1"]}>
        <span class={["text-xs", "text-muted-foreground"]}>输入 token</span>
        <span class={["text-lg", "font-medium"]}>
          {formatNumber(stats.inputTokens)}
        </span>
      </div>
      <div class={["flex", "flex-col", "gap-1"]}>
        <span class={["text-xs", "text-muted-foreground"]}>输出 token</span>
        <span class={["text-lg", "font-medium"]}>
          {formatNumber(stats.outputTokens)}
        </span>
      </div>
      {#if stats.partialRoundCount > 0}
        <div class={["flex", "flex-col", "gap-1"]}>
          <span class={["text-xs", "text-muted-foreground"]}>部分轮次</span>
          <span class={["text-lg", "font-medium"]}>
            {stats.partialRoundCount}
          </span>
        </div>
      {/if}
    </div>

    <div class={["flex", "flex-col", "gap-3"]}>
      {#each stats.rounds as round, index (round.roundId)}
        <section class={["flex", "flex-col", "gap-1"]}>
          <div class={["flex", "items-center", "justify-between", "gap-2"]}>
            <span class={["text-sm", "font-medium"]}>
              第 {index + 1} 轮
              {#if round.partial}
                <span class={["text-muted-foreground", "font-normal"]}>
                  （部分）
                </span>
              {/if}
            </span>
            <span class={["text-xs", "text-muted-foreground"]}>
              {formatTime(round.createdAt)}
            </span>
          </div>
          <div
            class={[
              "flex",
              "flex-wrap",
              "gap-x-4",
              "gap-y-1",
              "text-xs",
              "text-muted-foreground",
            ]}
          >
            <span>{round.model}</span>
            <span>{stopCauseLabels[round.stopCause]}</span>
            <span>{formatDuration(round.durationMilliseconds)}</span>
            <span>{round.stepCount} 步</span>
            <span>{round.toolCallCount} 次工具</span>
            <span>输入 {formatNumber(round.inputTokens)}</span>
            <span>输出 {formatNumber(round.outputTokens)}</span>
          </div>
        </section>
      {/each}
    </div>
  {/if}
</div>
