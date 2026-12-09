<script lang="ts">
  import { RiAddLine, RiFilter3Line, RiSearchLine } from "remixicon-svelte";

  import { Button } from "$lib/components/ui/button";
</script>

<div class={["flex", "h-full", "flex-col"]}>
  <div
    class={["flex", "h-9", "shrink-0", "items-center", "justify-end", "px-6"]}
  >
    <div class={["flex", "items-center", "gap-2"]}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="搜索面试"
        title="搜索面试"
      >
        <RiSearchLine />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="筛选面试"
        title="筛选面试"
      >
        <RiFilter3Line />
      </Button>
      <Button size="sm">
        <RiAddLine />
        新建面试
      </Button>
    </div>
  </div>

  <div class={["flex-1", "overflow-y-auto"]}>
    <!-- TODO: build the mock interview page. -->
  </div>
</div>
