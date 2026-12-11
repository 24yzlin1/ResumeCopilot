<script lang="ts">
  import { RiAddLine, RiMicLine } from "remixicon-svelte";

  import { Button } from "$lib/components/ui/button";
  import * as Empty from "$lib/components/ui/empty";
</script>

<div class={["flex", "h-full", "flex-col"]}>
  <div
    class={["flex", "h-9", "shrink-0", "items-center", "justify-end", "px-6"]}
  >
    <Button>
      <RiAddLine />
      新建面试
    </Button>
  </div>

  <Empty.Root>
    <Empty.Media variant="icon">
      <RiMicLine />
    </Empty.Media>
    <Empty.Title>还没有面试任务</Empty.Title>
    <Empty.Description>
      选好求职档案和岗位，开始一场模拟面试。
    </Empty.Description>
  </Empty.Root>
</div>

<!-- TODO(owner E): open the creation flow from the top bar button. -->
