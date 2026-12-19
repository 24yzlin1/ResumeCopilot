<script lang="ts">
  import { RiAddLine, RiQuestionLine } from "remixicon-svelte";
  import { push } from "svelte-spa-router";
  import { toast } from "svelte-sonner";

  import type { InterviewRecord, InterviewScore } from "$shared/interview";
  import { listInterviews } from "@/common/api/interviews";
  import { resolveRequestError } from "@/common/errors";
  import * as Page from "@/common/components/page";
  import { Button } from "$lib/components/ui/button";
  import * as Empty from "$lib/components/ui/empty";
  import * as Item from "$lib/components/ui/item";
  import { Skeleton } from "$lib/components/ui/skeleton";

  import InterviewCreateSheet from "./InterviewCreateSheet.svelte";
  import InterviewRadar from "./InterviewRadar.svelte";

  const skeletonCards = [0, 1, 2, 3];
  const emptyScores: InterviewScore = {
    logic: 0,
    expression: 0,
    roleMatch: 0,
    star: 0,
  };

  let sheetOpen = $state(false);
  let records = $state<InterviewRecord[]>([]);
  let loading = $state(true);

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
        <!-- TODO: 恢复面试列表加载时的加载文字 -->
        <div class={["grid", "gap-3", "sm:grid-cols-2"]}>
          {#each skeletonCards as item (item)}
            <Item.Root
              variant="muted"
              class={[
                "flex",
                "h-64",
                "min-w-0",
                "flex-col",
                "items-stretch",
                "overflow-hidden",
              ]}
            >
              <Item.Content class={["min-w-0", "flex-1"]}>
                <Skeleton class={["h-4", "w-28"]} />
                <div
                  class={[
                    "flex",
                    "min-h-0",
                    "flex-1",
                    "items-center",
                    "justify-center",
                    "py-1",
                  ]}
                >
                  <Skeleton class={["aspect-[7/5]", "w-full", "max-w-60"]} />
                </div>
                <Skeleton class={["mt-auto", "h-3", "w-24"]} />
              </Item.Content>
            </Item.Root>
          {/each}
        </div>
      {:else if records.length === 0}
        <Empty.Root class={["border-none"]}>
          <Empty.Media variant="icon">
            <RiQuestionLine class="size-5" />
          </Empty.Media>
          <Empty.Title>还没有面试记录</Empty.Title>
          <Empty.Description>点右上角「新建面试」开始演练</Empty.Description>
        </Empty.Root>
      {:else}
        <div class={["grid", "gap-3", "sm:grid-cols-2"]}>
          {#each records as record (record.id)}
            {@const score = getScore(record)}
            <Item.Root
              variant="muted"
              role="button"
              tabindex={0}
              class={[
                "flex",
                "h-64",
                "min-w-0",
                "flex-col",
                "items-stretch",
                "overflow-hidden",
                "cursor-pointer",
                "text-left",
                "transition-colors",
                "hover:bg-muted",
                "focus-visible:bg-muted",
              ]}
              onclick={() => openInterview(record.id)}
              onkeydown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  openInterview(record.id);
                }
              }}
            >
              <Item.Content class={["min-w-0", "flex-1"]}>
                <Item.Title class={["max-w-full"]}>
                  {record.targetRole}
                </Item.Title>
                <div
                  class={[
                    "flex",
                    "min-h-0",
                    "flex-1",
                    "items-center",
                    "justify-center",
                    "py-1",
                  ]}
                >
                  <InterviewRadar
                    scores={record.summary?.scores ?? emptyScores}
                    class="h-full w-full"
                    centerScore={score === undefined ? "--" : `${score}'`}
                    label={`${record.targetRole} 能力雷达图`}
                  />
                </div>
                <Item.Description
                  class={["mt-auto", "shrink-0", "text-xs", "font-mono"]}
                >
                  {formatDate(record.createdAt)}
                </Item.Description>
              </Item.Content>
            </Item.Root>
          {/each}
        </div>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>

<InterviewCreateSheet bind:open={sheetOpen} onCreated={loadRecords} />
