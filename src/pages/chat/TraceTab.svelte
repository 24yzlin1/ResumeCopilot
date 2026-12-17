<script lang="ts">
  import type { ToolCallRecord } from "$shared/chat";

  import TraceList from "./TraceList.svelte";

  // TODO(owner D): replace the placeholder with the conversation run history.
  const toolCalls = $state<ToolCallRecord[]>([]);
</script>

<div class={["flex", "flex-col", "gap-4"]}>
  <TraceList {toolCalls} />
</div>
