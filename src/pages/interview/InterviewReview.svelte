<script lang="ts">
  import { RiQuestionLine, RiRobot2Line } from "remixicon-svelte";

  import type {
    InterviewRecord,
    InterviewScore,
    InterviewStep,
  } from "$shared/interview";
  import * as Panel from "@/common/components/panel";
  import { profileStore } from "@/common/stores/profile.svelte";
  import * as Avatar from "$lib/components/ui/avatar";
  import { Badge } from "$lib/components/ui/badge";
  import * as Bubble from "$lib/components/ui/bubble";
  import * as Message from "$lib/components/ui/message";
  import * as Trace from "$lib/components/ui/trace";

  import InterviewRadar from "./InterviewRadar.svelte";
  import Markdown from "@/common/components/Markdown.svelte";

  type ResultTab = "summary" | "answers";

  const {
    record,
    activeTab = "summary",
  }: {
    record: InterviewRecord;
    activeTab?: ResultTab;
  } = $props();

  const scoreTitles = [
    { min: 90, title: "卓越表现" },
    { min: 80, title: "优秀表现" },
    { min: 70, title: "良好表现" },
    { min: 60, title: "基础达标" },
    { min: 0, title: "潜力待发" },
  ] as const;

  function getScoreTitle(score: number): string {
    return scoreTitles.find((entry) => score >= entry.min)?.title ?? "潜力待发";
  }

  function averageScore(scores: InterviewScore): number {
    return (
      (scores.logic + scores.expression + scores.roleMatch + scores.star) / 4
    );
  }

  const displayName = $derived(profileStore.profile?.name.trim() || "用户");
  const avatarLetter = $derived.by(() => {
    const characters = Array.from(displayName);

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });

  const askedSteps = $derived(
    record.steps.filter(
      (step: InterviewStep) =>
        step.question.length > 0 && step.status !== "pending",
    ),
  );

  const summary = $derived(record.summary);

  let openSteps = $state<Record<string, boolean>>({});

  function isStepOpen(stepId: string): boolean {
    return openSteps[stepId] ?? true;
  }

  function setStepOpen(stepId: string, open: boolean): void {
    openSteps[stepId] = open;
  }
</script>

<div class={["flex", "flex-col", "gap-6"]}>
  {#if activeTab === "summary" && summary}
    <Panel.Root>
      <Panel.Content>
        <div
          class={[
            "flex",
            "flex-col",
            "items-center",
            "gap-4",
            "sm:flex-row",
            "sm:gap-6",
          ]}
        >
          <InterviewRadar
            scores={summary.scores}
            class="w-full max-w-60 shrink-0"
          />
          <div
            class={[
              "flex",
              "flex-col",
              "items-center",
              "gap-2",
              "sm:items-start",
            ]}
          >
            <p
              class={["text-4xl", "font-semibold", "tabular-nums", "font-mono"]}
            >
              {summary.averageScore.toFixed(0)}'
            </p>
            <Badge>{getScoreTitle(summary.averageScore)}</Badge>
          </div>
        </div>
      </Panel.Content>
    </Panel.Root>

    {#if summary.weaknesses.length > 0}
      <section class={["flex", "flex-col", "gap-3"]}>
        {#each summary.weaknesses as weakness, index (index)}
          <p class={["text-sm", "leading-relaxed"]}>{weakness}</p>
        {/each}
      </section>
    {/if}
  {/if}
  {#if activeTab === "answers" && askedSteps}
    {#each askedSteps as step (step.id)}
      {@const stepScores = step.scores}
      <section class={["flex", "flex-col", "gap-3"]}>
        <Trace.Root>
          <Trace.Collapsible
            open={isStepOpen(step.id)}
            onOpenChange={(open) => setStepOpen(step.id, open)}
          >
            <Trace.CollapsibleTrigger>
              <Trace.Line>
                <Trace.Icon><RiQuestionLine /></Trace.Icon>
                <Trace.Title>
                  第 {step.index + 1} 题 · {step.topic}
                </Trace.Title>
              </Trace.Line>
            </Trace.CollapsibleTrigger>
            <Trace.CollapsibleContent class={["text-[unset]"]}>
              <Message.Group class={["flex", "flex-col", "gap-4"]}>
                <Message.Root align="start">
                  <Message.Avatar>
                    <Avatar.Root>
                      <Avatar.Fallback>
                        <RiRobot2Line class="size-4" />
                      </Avatar.Fallback>
                    </Avatar.Root>
                  </Message.Avatar>
                  <Message.Content>
                    <Bubble.Root variant="muted">
                      <Bubble.Content class={["whitespace-pre-wrap"]}>
                        <p>{step.question}</p>
                      </Bubble.Content>
                    </Bubble.Root>
                  </Message.Content>
                </Message.Root>

                {#if step.transcript !== undefined && step.transcript.length > 0}
                  <Message.Root align="end">
                    <Message.Avatar>
                      <Avatar.Root>
                        <Avatar.Fallback>{avatarLetter}</Avatar.Fallback>
                      </Avatar.Root>
                    </Message.Avatar>
                    <Message.Content>
                      <Bubble.Root variant="default">
                        <Bubble.Content class={["whitespace-pre-wrap"]}>
                          {step.transcript}
                        </Bubble.Content>
                      </Bubble.Root>
                    </Message.Content>
                  </Message.Root>
                {/if}

                {#if stepScores !== undefined}
                  {@const stepAverage = averageScore(stepScores)}
                  <Message.Root align="start">
                    <Message.Avatar>
                      <Avatar.Root>
                        <Avatar.Fallback>
                          <RiRobot2Line class="size-4" />
                        </Avatar.Fallback>
                      </Avatar.Root>
                    </Message.Avatar>

                    <Message.Content>
                      {#if step.comment !== undefined && step.comment.length > 0}
                        <Bubble.Root variant="muted">
                          <Bubble.Content
                            class={["flex", "w-full", "flex-col", "gap-3"]}
                          >
                            <p>{step.comment}</p>
                          </Bubble.Content>
                        </Bubble.Root>
                      {/if}
                      <Bubble.Root variant="muted">
                        <Bubble.Content
                          class={["flex", "w-full", "flex-col", "gap-3"]}
                        >
                          <div
                            class={[
                              "flex",
                              "flex-col",
                              "items-center",
                              "gap-2",
                            ]}
                          >
                            <InterviewRadar
                              scores={stepScores}
                              class="w-full max-w-64"
                              label="单题评分雷达图"
                              centerScore={`${stepAverage.toFixed(0)}'`}
                            />
                          </div>
                        </Bubble.Content>
                      </Bubble.Root>
                    </Message.Content>
                  </Message.Root>
                {/if}
              </Message.Group>
            </Trace.CollapsibleContent>
          </Trace.Collapsible>
        </Trace.Root>
      </section>
    {/each}
  {/if}
</div>
