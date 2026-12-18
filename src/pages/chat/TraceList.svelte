<script lang="ts">
  import type { ToolCallRecord, ToolCallStatus } from "$shared/chat";
  import { RiRobot2Line, RiToolsLine, RiUserLine } from "remixicon-svelte";

  import Markdown from "@/common/components/Markdown.svelte";
  import * as CodeBlock from "$lib/components/ui/code-block";
  import * as Trace from "$lib/components/ui/trace";

  const {
    toolCalls,
    userContent = "",
    assistantContent = "",
    inputTokens,
    outputTokens,
  }: {
    toolCalls: ToolCallRecord[];
    userContent?: string;
    assistantContent?: string;
    inputTokens?: number;
    outputTokens?: number;
  } = $props();

  const openStates = $state<Record<string, boolean>>({});

  const toolTitles: Record<string, string> = {
    read_profile: "读取求职档案",
    list_files: "查看历史文件",
    read_file: "读取文件",
    read_resume: "读取简历",
    jd_diff: "比对 JD 差距",
    propose_bullet: "生成改写建议",
    update_resume: "发送文件",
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

  function isOpen(key: string, defaultOpen = false): boolean {
    const stored = openStates[key];

    if (stored !== undefined) {
      return stored;
    }

    return defaultOpen;
  }

  function setOpen(key: string, open: boolean): void {
    openStates[key] = open;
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

  function formatTokens(tokens: number): string {
    return `${tokens.toLocaleString("en-US")} tokens`;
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

{#if userContent.trim().length > 0 || toolCalls.length > 0 || assistantContent.trim().length > 0}
  <Trace.Root>
    {#if userContent.trim().length > 0}
      <Trace.Collapsible
        open={isOpen("user-input")}
        onOpenChange={(open) => setOpen("user-input", open)}
      >
        <Trace.CollapsibleTrigger>
          <Trace.Line>
            <Trace.Icon><RiUserLine /></Trace.Icon>
            <Trace.Title>用户输入</Trace.Title>
            {#if inputTokens !== undefined}
              <Trace.Description class={["font-mono"]}>
                {formatTokens(inputTokens)}
              </Trace.Description>
            {/if}
          </Trace.Line>
        </Trace.CollapsibleTrigger>
        <Trace.CollapsibleContent>
          <p class={["whitespace-pre-wrap", "text-foreground"]}>
            {userContent}
          </p>
        </Trace.CollapsibleContent>
      </Trace.Collapsible>
    {/if}

    {#each toolCalls as call (call.id)}
      <Trace.Collapsible
        open={isOpen(
          call.id,
          call.status === "running" || call.status === "error",
        )}
        onOpenChange={(open) => setOpen(call.id, open)}
      >
        <Trace.CollapsibleTrigger>
          <Trace.Line status={resolveStatus(call.status)}>
            <Trace.Icon><RiToolsLine /></Trace.Icon>
            <Trace.Title>{resolveTitle(call)}</Trace.Title>
            <Trace.Description class={["font-mono"]}>
              {formatDuration(call)}
            </Trace.Description>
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
          </div>
        </Trace.CollapsibleContent>
      </Trace.Collapsible>
    {/each}

    {#if assistantContent.trim().length > 0}
      <Trace.Collapsible
        open={isOpen("assistant-output")}
        onOpenChange={(open) => setOpen("assistant-output", open)}
      >
        <Trace.CollapsibleTrigger>
          <Trace.Line>
            <Trace.Icon><RiRobot2Line /></Trace.Icon>
            <Trace.Title>AI 输出</Trace.Title>
            {#if outputTokens !== undefined}
              <Trace.Description class={["font-mono"]}>
                {formatTokens(outputTokens)}
              </Trace.Description>
            {/if}
          </Trace.Line>
        </Trace.CollapsibleTrigger>
        <Trace.CollapsibleContent>
          <div class={["text-foreground"]}>
            <Markdown markdown={assistantContent} />
          </div>
        </Trace.CollapsibleContent>
      </Trace.Collapsible>
    {/if}
  </Trace.Root>
{/if}
