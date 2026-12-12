<script lang="ts">
  import Composer from "@/common/components/Composer.svelte";
  import * as Page from "@/common/components/page";
  import { Button } from "$lib/components/ui/button";

  import InterviewRunner from "./InterviewRunner.svelte";

  // TODO(owner E): load the interview record by id and bind the title.
  // TODO(owner E): render InterviewReview when the run is done or aborted.
  // TODO(owner C): submit answers and move through the question workflow.

  function finishInterview(): void {
    // TODO(owner C/E): end the interview through POST /api/interviews/:id/end.
  }

  function handleAnswer(_message: string): void {
    // TODO(owner C/E): submit the answer through the answers endpoint.
  }
</script>

<Page.Root>
  <Page.Header>
    {#snippet actions()}
      <Button variant="secondary" size="sm" onclick={finishInterview}>
        结束面试
      </Button>
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container size="2xl">
      <InterviewRunner />
    </Page.Container>
  </Page.Body>
</Page.Root>

<Composer onSend={handleAnswer} />
