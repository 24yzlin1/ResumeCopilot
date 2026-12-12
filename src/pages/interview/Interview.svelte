<script lang="ts">
  import { RiAddLine, RiMicLine } from "remixicon-svelte";

  import * as Page from "@/common/components/page";
  import { Button } from "$lib/components/ui/button";
  import * as Empty from "$lib/components/ui/empty";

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
      <Empty.Root class={["border-none"]}>
        <Empty.Media variant="icon">
          <RiMicLine />
        </Empty.Media>
        <Empty.Title>还没有面试任务</Empty.Title>
      </Empty.Root>
    </Page.Container>
  </Page.Body>
</Page.Root>

<InterviewCreateSheet bind:open={sheetOpen} />
