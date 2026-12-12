<script lang="ts">
  import type { ToolCallRecord, ToolCallStatus } from "$shared/chat";
  import { RiToolsLine } from "remixicon-svelte";

  import * as CodeBlock from "$lib/components/ui/code-block";
  import * as Trace from "$lib/components/ui/trace";

  const { toolCalls }: { toolCalls: ToolCallRecord[] } = $props();

  const openStates = $state<Record<string, boolean>>({});

  const toolTitles: Record<string, string> = {
    read_profile: "读取求职档案",
    read_resume: "读取简历",
    jd_diff: "比对 JD 差距",
    propose_bullet: "生成改写建议",
    update_resume: "更新简历",
    save_memory: "写入记忆",
  };

  function resolveTitle(call: ToolCallRecord): string {
    return toolTitles[call.name] ?? call.name;
  }

  function resolveStatus(
    status: ToolCallStatus,
  ): Trace.TraceLineStatus | undefined {
    if (status === "running") {
      return "running";
    }

    if (status === "error") {
      return "error";
    }

    if (status === "pending") {
      return "pending";
    }

    return undefined;
  }

  function isOpen(call: ToolCallRecord): boolean {
    const stored = openStates[call.id];

    if (stored !== undefined) {
      return stored;
    }

    return call.status === "running" || call.status === "error";
  }

  function setOpen(callId: string, open: boolean): void {
    openStates[callId] = open;
  }

  function formatDuration(call: ToolCallRecord): string {
    if (call.durationMilliseconds === undefined) {
      return call.status === "running" ? "执行中" : "";
    }

    if (call.durationMilliseconds < 1000) {
      return `${call.durationMilliseconds}ms`;
    }

    return `${(call.durationMilliseconds / 1000).toFixed(1)}s`;
  }

  function stringifyPayload(payload: unknown): string {
    if (payload === undefined) {
      return "";
    }

    try {
      return JSON.stringify(payload, null, 2) ?? String(payload);
    } catch {
      return String(payload);
    }
  }
</script>

{#if toolCalls.length > 0}
  <Trace.Root>
    {#each toolCalls as call (call.id)}
      <Trace.Collapsible
        open={isOpen(call)}
        onOpenChange={(open) => setOpen(call.id, open)}
      >
        <Trace.CollapsibleTrigger>
          <Trace.Line status={resolveStatus(call.status)}>
            <Trace.Icon><RiToolsLine /></Trace.Icon>
            <Trace.Title>{resolveTitle(call)}</Trace.Title>
            <Trace.Description>{formatDuration(call)}</Trace.Description>
          </Trace.Line>
        </Trace.CollapsibleTrigger>
        <Trace.CollapsibleContent>
          <div class={["flex", "flex-col", "gap-2", "pt-2", "pl-6"]}>
            <CodeBlock.Root size="sm">
              <CodeBlock.Header>
                <CodeBlock.Title>输入</CodeBlock.Title>
                <CodeBlock.Actions>
                  <CodeBlock.CopyButton value={stringifyPayload(call.input)} />
                </CodeBlock.Actions>
              </CodeBlock.Header>
              <CodeBlock.Content
                code={stringifyPayload(call.input)}
                wrap
                class={["max-h-48"]}
              />
            </CodeBlock.Root>

            {#if call.output !== undefined && call.output !== null}
              <CodeBlock.Root size="sm">
                <CodeBlock.Header>
                  <CodeBlock.Title>观测</CodeBlock.Title>
                  <CodeBlock.Actions>
                    <CodeBlock.CopyButton
                      value={stringifyPayload(call.output)}
                    />
                  </CodeBlock.Actions>
                </CodeBlock.Header>
                <CodeBlock.Content
                  code={stringifyPayload(call.output)}
                  wrap
                  class={["max-h-48"]}
                />
              </CodeBlock.Root>
            {/if}

            {#if call.errorMessage !== undefined}
              <p class={["text-destructive", "text-xs"]}>{call.errorMessage}</p>
            {/if}
          </div>
        </Trace.CollapsibleContent>
      </Trace.Collapsible>
    {/each}
  </Trace.Root>
{/if}
