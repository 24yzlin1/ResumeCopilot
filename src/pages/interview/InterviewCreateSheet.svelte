<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import * as Field from "$lib/components/ui/field";
  import { Input } from "$lib/components/ui/input";
  import * as Sheet from "$lib/components/ui/sheet";
  import { Textarea } from "$lib/components/ui/textarea";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let targetRole = $state("");
  let totalQuestions = $state(5);
  let difficulty = $state("");
  let jobDescription = $state("");

  const canCreate = $derived(targetRole.trim().length > 0);

  $effect(() => {
    if (!open) {
      return;
    }

    targetRole = "";
    totalQuestions = 5;
    difficulty = "";
    jobDescription = "";
  });

  function create(): void {
    // TODO(owner C): create the interview through
    // POST /api/profiles/:profileId/interviews.
    // TODO(owner E): navigate to /interview/:interviewId after creation.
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
          <Input id="interview-difficulty" bind:value={difficulty} />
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
      <Button class={["w-full"]} disabled={!canCreate} onclick={create}>
        创建
      </Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
