<script lang="ts">
  import type {
    InterviewRecord,
    InterviewScore,
    InterviewStep,
  } from "$shared/interview";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Item from "$lib/components/ui/item";
  import * as Progress from "$lib/components/ui/progress";

  const {
    record,
  }: {
    record: InterviewRecord;
  } = $props();

  const scoreLabels: Record<keyof InterviewScore, string> = {
    logic: "逻辑",
    expression: "表达",
    roleMatch: "岗位匹配",
    star: "STAR",
  };

  const scoreEntries = $derived.by(() => {
    const scores = record.summary?.scores;

    if (scores === undefined) {
      return [] as Array<{ key: keyof InterviewScore; label: string; value: number }>;
    }

    return (Object.keys(scoreLabels) as Array<keyof InterviewScore>).map((key) => ({
      key,
      label: scoreLabels[key],
      value: scores[key],
    }));
  });

  const askedSteps = $derived(
    record.steps.filter(
      (step: InterviewStep) => step.question.length > 0 && step.status !== "pending",
    ),
  );

  const summary = $derived(record.summary);

  // Radar geometry: four axes at 0/90/180/270 degrees, no grid or labels.
  function radarPoints(values: number[], radius: number): string {
    const center = 100;
    const angles = [-90, 0, 90, 180];

    return values
      .map((value, index) => {
        const radians = (angles[index] * Math.PI) / 180;
        const distance = (value / 100) * radius;

        return `${center + Math.cos(radians) * distance},${center + Math.sin(radians) * distance}`;
      })
      .join(" ");
  }

  const radarValues = $derived(
    scoreEntries.length === 4 ? scoreEntries.map((entry) => entry.value) : [0, 0, 0, 0],
  );
</script>

<div class={["flex", "flex-col", "gap-6"]}>
  <section class={["flex", "flex-col", "gap-3"]}>
    <h2 class={["text-sm", "font-medium"]}>复盘概览</h2>
    {#if summary === undefined}
      <p class={["text-sm", "text-muted-foreground"]}>本次面试暂无评分数据</p>
    {:else}
      <div class={["flex", "flex-wrap", "items-center", "gap-6"]}>
        <div class={["shrink-0"]}>
          <svg viewBox="0 0 200 200" class={["size-48"]} aria-label="四维能力雷达图">
            <polygon
              points={radarPoints(radarValues, 88)}
              fill="color-mix(in oklch, var(--primary) 25%, transparent)"
              stroke="var(--primary)"
              stroke-width="2"
            />
          </svg>
        </div>
        <div class={["flex", "min-w-48", "flex-1", "flex-col", "gap-3"]}>
          <p class={["text-3xl", "font-semibold"]}>
            {summary.averageScore.toFixed(0)} 分
          </p>
          {#each scoreEntries as entry (entry.key)}
            <div class={["flex", "flex-col", "gap-1"]}>
              <div class={["flex", "justify-between", "text-xs"]}>
                <span>{entry.label}</span>
                <span>{entry.value.toFixed(0)}</span>
              </div>
              <Progress.Root value={entry.value} max={100} class={["h-2"]} />
            </div>
          {/each}
        </div>
      </div>
      {#if summary.weaknesses.length > 0}
        <div class={["flex", "flex-col", "gap-2"]}>
          <span class={["text-xs", "text-muted-foreground"]}>待提升</span>
          {#each summary.weaknesses as weakness, index (index)}
            <p class={["text-sm"]}>{weakness}</p>
          {/each}
        </div>
      {/if}
    {/if}
  </section>

  <section class={["flex", "flex-col", "gap-3"]}>
    <h2 class={["text-sm", "font-medium"]}>问答记录</h2>
    {#if askedSteps.length === 0}
      <p class={["text-sm", "text-muted-foreground"]}>本次面试没有作答记录</p>
    {:else}
      <Item.Group>
        {#each askedSteps as step (step.id)}
          <Item.Root size="sm" class={["items-start"]}>
            <Item.Media>
              <Avatar.Root class={["size-8"]}>
                <Avatar.Fallback>{step.index + 1}</Avatar.Fallback>
              </Avatar.Root>
            </Item.Media>
            <Item.Content>
              <Item.Title>{step.topic}</Item.Title>
              <Item.Description class={["whitespace-pre-wrap", "line-clamp-none"]}>
                {step.question}
              </Item.Description>
              {#if step.transcript !== undefined && step.transcript.length > 0}
                <Item.Description class={["whitespace-pre-wrap", "line-clamp-none"]}>
                  你的回答：{step.transcript}
                </Item.Description>
              {/if}
              {#if step.scores !== undefined}
                <Item.Description class={["line-clamp-none"]}>
                  得分：逻辑 {step.scores.logic} · 表达 {step.scores.expression} ·
                  岗位匹配 {step.scores.roleMatch} · STAR {step.scores.star}
                </Item.Description>
              {/if}
            </Item.Content>
          </Item.Root>
        {/each}
      </Item.Group>
    {/if}
  </section>
</div>
