<script lang="ts">
  import { RiAddLine } from "remixicon-svelte";

  import * as Page from "@/common/components/page";
  import { Button } from "$lib/components/ui/button";

  import InterviewCreateSheet from "./InterviewCreateSheet.svelte";

  let sheetOpen = $state(false);

  // TODO(owner C): load the single profile's interviews from the API.
  // TODO(owner E): render the loaded interview list.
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
        <RiAddLine />
        新建面试
      </Button>
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container>
      <!-- TODO(owner E): render the loaded interview list. -->
    </Page.Container>
  </Page.Body>
</Page.Root>

<InterviewCreateSheet bind:open={sheetOpen} />
