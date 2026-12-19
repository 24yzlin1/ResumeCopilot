<script lang="ts">
  import { RiSparklingLine } from "remixicon-svelte";
  import { push } from "svelte-spa-router";
  import { toast } from "svelte-sonner";

  import type { CreateInterviewInput } from "$shared/interview";
  import { createInterview, recommendInterview } from "@/common/api/interviews";
  import { resolveRequestError } from "@/common/errors";
  import { Button } from "$lib/components/ui/button";
  import * as Field from "$lib/components/ui/field";
  import { Input } from "$lib/components/ui/input";
  import * as Select from "$lib/components/ui/select";
  import * as Sheet from "$lib/components/ui/sheet";
  import { Spinner } from "$lib/components/ui/spinner";
  import { Textarea } from "$lib/components/ui/textarea";

  let {
    open = $bindable(false),
    onCreated,
  }: {
    open?: boolean;
    onCreated?: () => void;
  } = $props();

  let targetRole = $state("");
  let totalQuestions = $state(5);
  let difficulty = $state("");
  let jobDescription = $state("");
  let submitting = $state(false);
  let recommending = $state(false);
  let requestToken = 0;

  const formDisabled = $derived(recommending || submitting);
  const canCreate = $derived(
    targetRole.trim().length > 0 && !submitting && !recommending,
  );

  $effect(() => {
    if (!open) {
      return;
    }

    requestToken += 1;
    recommending = false;
    targetRole = "";
    totalQuestions = 5;
    difficulty = "";
    jobDescription = "";
  });

  async function recommend(): Promise<void> {
    if (recommending || submitting) {
      return;
    }

    const token = ++requestToken;
    recommending = true;

    try {
      const suggestion = await recommendInterview();

      if (token !== requestToken || !open) {
        return;
      }

      targetRole = suggestion.targetRole;
      totalQuestions = suggestion.totalQuestions;
      difficulty = suggestion.difficulty;
      jobDescription = suggestion.jobDescription;
    } catch (error) {
      if (token === requestToken && open) {
        toast.error(resolveRequestError(error));
      }
    } finally {
      if (token === requestToken) {
        recommending = false;
      }
    }
  }

  async function create(): Promise<void> {
    if (!canCreate) {
      return;
    }

    const input: CreateInterviewInput = {
      targetRole: targetRole.trim(),
      totalQuestions,
      difficulty: difficulty.length > 0 ? difficulty : undefined,
      jobDescription:
        jobDescription.trim().length > 0 ? jobDescription.trim() : undefined,
    };

    submitting = true;

    try {
      const record = await createInterview(input);
      open = false;
      onCreated?.();
      await push(`/interview/${record.id}`);
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      submitting = false;
    }
  }
</script>

<Sheet.Root bind:open>
  <Sheet.Content side="right">
    <Sheet.Header>
      <Sheet.Title>新建面试</Sheet.Title>
      <Sheet.Description class={["sr-only"]}>面试配置</Sheet.Description>
    </Sheet.Header>

    <div class={["flex", "flex-1", "flex-col", "overflow-y-auto", "px-6"]}>
      <Field.Group>
        <Field.Field>
          <Field.Label for="interview-target-role">目标岗位</Field.Label>
          <Input
            id="interview-target-role"
            disabled={formDisabled}
            bind:value={targetRole}
          />
        </Field.Field>
        <Field.Field>
          <Field.Label for="interview-total-questions">题目数量</Field.Label>
          <Input
            id="interview-total-questions"
            type="number"
            min={1}
            max={50}
            disabled={formDisabled}
            bind:value={totalQuestions}
          />
        </Field.Field>
        <Field.Field>
          <Field.Label for="interview-difficulty">难度</Field.Label>
          <Select.Root
            type="single"
            disabled={formDisabled}
            bind:value={difficulty}
          >
            <Select.Trigger id="interview-difficulty" class={["w-full"]}>
              <Select.Value placeholder="选择难度" />
            </Select.Trigger>
            <Select.Content>
              <Select.Group>
                <Select.Item value="简单" label="简单">简单</Select.Item>
                <Select.Item value="中等" label="中等">中等</Select.Item>
                <Select.Item value="困难" label="困难">困难</Select.Item>
              </Select.Group>
            </Select.Content>
          </Select.Root>
        </Field.Field>
        <Field.Field>
          <Field.Label for="interview-job-description">岗位描述</Field.Label>
          <Textarea
            id="interview-job-description"
            disabled={formDisabled}
            bind:value={jobDescription}
          />
        </Field.Field>
      </Field.Group>
    </div>

    <Sheet.Footer class={["flex-row"]}>
      <Button
        variant="secondary"
        class={["flex-1"]}
        disabled={recommending || submitting}
        onclick={() => void recommend()}
      >
        {#if recommending}
          <Spinner />
        {:else}
          <RiSparklingLine class="size-4" />
        {/if}
        智能推荐
      </Button>
      <Button
        class={["flex-1"]}
        disabled={!canCreate}
        onclick={() => void create()}
      >
        {#if submitting}
          <Spinner />
        {/if}
        立即开始
      </Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
