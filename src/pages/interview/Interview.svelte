<script lang="ts">
  import { RiAddLine, RiQuestionLine } from "remixicon-svelte";
  import { push } from "svelte-spa-router";
  import { toast } from "svelte-sonner";

  import type { InterviewRecord, RunStatus } from "$shared/interview";
  import { listInterviews } from "@/common/api/interviews";
  import { resolveRequestError } from "@/common/errors";
  import * as Page from "@/common/components/page";
  import { Button } from "$lib/components/ui/button";
  import * as Empty from "$lib/components/ui/empty";
  import * as Item from "$lib/components/ui/item";

  import InterviewCreateSheet from "./InterviewCreateSheet.svelte";

  let sheetOpen = $state(false);
  let records = $state<InterviewRecord[]>([]);
  let loading = $state(true);

  const statusLabel: Record<RunStatus, string> = {
    idle: "未开始",
    running: "进行中",
    scoring: "评分中",
    done: "已完成",
    aborted: "已中止",
  };

  const statusDot: Record<RunStatus, string> = {
    idle: "bg-muted-foreground/50",
    running: "bg-primary",
    scoring: "bg-primary/60",
    done: "bg-primary",
    aborted: "bg-destructive",
  };

  function formatDate(value: string): string {
    return new Date(value).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getScore(record: InterviewRecord): number | undefined {
    const score = record.summary?.averageScore;

    return score === undefined ? undefined : Math.round(score);
  }

  async function loadRecords(): Promise<void> {
    loading = true;

    try {
      records = await listInterviews();
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void loadRecords();
  });

  function openInterview(interviewId: string): void {
    void push(`/interview/${interviewId}`);
  }
</script>

<Page.Root>
  <Page.Header>
    {#snippet title()}
      模拟面试
    {/snippet}
    {#snippet actions()}
      <Button
        size="sm"
        onclick={() => {
          sheetOpen = true;
        }}
      >
        <RiAddLine class="size-4" />
        新建面试
      </Button>
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container>
      {#if loading}
        <p class={["text-sm", "text-muted-foreground"]}>正在加载面试记录…</p>
      {:else if records.length === 0}
        <Empty.Root class={["border-none"]}>
          <Empty.Media variant="icon">
            <RiQuestionLine class="size-5" />
          </Empty.Media>
          <Empty.Title>还没有面试记录</Empty.Title>
          <Empty.Description>点右上角「新建面试」开始演练</Empty.Description>
        </Empty.Root>
      {:else}
        <Item.Group class={["gap-0"]}>
          {#each records as record, index (record.id)}
            {#if index > 0}
              <Item.Separator class={["my-0"]} />
            {/if}
            <Item.Root
              size="sm"
              role="button"
              tabindex={0}
              class={["rounded-lg", "px-2", "py-2.5", "transition-colors", "hover:bg-muted/60", "focus-visible:bg-muted/60"]}
              onclick={() => openInterview(record.id)}
              onkeydown={(event) => {
                if (event.key === "Enter") {
                  openInterview(record.id);
                }
              }}
            >
              <Item.Content>
                <div class={["flex", "items-center", "justify-between", "gap-3"]}>
                  <div class={["flex", "items-center", "gap-2"]}>
                    <span class={["size-2", "shrink-0", "rounded-full", statusDot[record.status]]}></span>
                    <Item.Title>{record.targetRole}</Item.Title>
                  </div>
                  {#if getScore(record) !== undefined}
                    <span class={["shrink-0", "text-sm", "font-medium", "tabular-nums"]}>
                      {getScore(record)} 分
                    </span>
                  {/if}
                </div>
                <Item.Description class={["line-clamp-none"]}>
                  {statusLabel[record.status]} · 第 {record.currentQuestionIndex +
                    1}/{record.totalQuestions} 题 · {formatDate(record.createdAt)}
                </Item.Description>
              </Item.Content>
            </Item.Root>
          {/each}
        </Item.Group>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>

<InterviewCreateSheet bind:open={sheetOpen} onCreated={loadRecords} />
