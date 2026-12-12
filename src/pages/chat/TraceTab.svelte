<script lang="ts">
  import type { ToolCallRecord } from "$shared/chat";
  import { RiTimeLine } from "remixicon-svelte";

  import * as Empty from "$lib/components/ui/empty";

  import TraceList from "./TraceList.svelte";

  // TODO(owner D): replace the placeholder with the conversation run history.
  const toolCalls = $state<ToolCallRecord[]>([]);
</script>

<div class={["flex", "h-full", "flex-col", "gap-4", "px-6", "py-6"]}>
  <TraceList {toolCalls} />

  <Empty.Root class={["border-none"]}>
    <Empty.Media variant="icon">
      <RiTimeLine />
    </Empty.Media>
    <Empty.Title>暂无执行轨迹</Empty.Title>
    <Empty.Description>
      对话开始后，工具调用、耗时和记忆写入会显示在这里。
    </Empty.Description>
  </Empty.Root>
</div>
