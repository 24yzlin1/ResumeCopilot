<script lang="ts">
  import { push } from "svelte-spa-router";
  import { toast } from "svelte-sonner";

  import type { CreateInterviewInput } from "$shared/interview";
  import { createInterview } from "@/common/api/interviews";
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

  const canCreate = $derived(targetRole.trim().length > 0 && !submitting);

  $effect(() => {
    if (!open) {
      return;
    }

    targetRole = "";
    totalQuestions = 5;
    difficulty = "";
    jobDescription = "";
  });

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
          <Input id="interview-target-role" bind:value={targetRole} />
        </Field.Field>
        <Field.Field>
          <Field.Label for="interview-total-questions">题目数量</Field.Label>
          <Input
            id="interview-total-questions"
            type="number"
            min={1}
            max={50}
            bind:value={totalQuestions}
          />
        </Field.Field>
        <Field.Field>
          <Field.Label for="interview-difficulty">难度</Field.Label>
          <Select.Root type="single" bind:value={difficulty}>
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
            bind:value={jobDescription}
          />
        </Field.Field>
      </Field.Group>
    </div>

    <Sheet.Footer>
      <Button
        class={["w-full"]}
        disabled={!canCreate}
        onclick={() => void create()}
      >
        {#if submitting}
          <Spinner />
        {/if}
        创建
      </Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
