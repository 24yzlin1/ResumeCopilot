<script lang="ts">
  import type { PendingReplyState } from "$shared/chat";
  import {
    RiBrainLine,
    RiCheckLine,
    RiRefreshLine,
    RiRobot2Line,
    RiStopCircleLine,
  } from "remixicon-svelte";

  import * as Alert from "$lib/components/ui/alert";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Bubble from "$lib/components/ui/bubble";
  import { Button } from "$lib/components/ui/button";
  import * as Marker from "$lib/components/ui/marker";
  import * as Message from "$lib/components/ui/message";
  import { Spinner } from "$lib/components/ui/spinner";

  import TraceList from "./TraceList.svelte";

  const {
    reply,
    onStop,
    onRetry,
  }: {
    reply: PendingReplyState | null;
    onStop: () => void;
    onRetry: () => void;
  } = $props();
</script>

{#if reply !== null}
  <Message.Root align="start">
    <Message.Avatar>
      <Avatar.Root>
        <Avatar.Fallback>
          <RiRobot2Line class="size-4" />
        </Avatar.Fallback>
      </Avatar.Root>
    </Message.Avatar>

    <Message.Content>
      <div class={["flex", "flex-col", "gap-3"]}>
        <div
          class={[
            "flex",
            "items-center",
            "gap-2",
            "text-muted-foreground",
            "text-sm",
          ]}
        >
          {#if reply.errorMessage === undefined}
            <Spinner class={["size-3"]} />
          {/if}
          <span>{reply.statusLine}</span>
        </div>

        <TraceList toolCalls={reply.toolCalls} />

        {#if reply.content.length > 0}
          <Bubble.Root variant="muted">
            <Bubble.Content class={["whitespace-pre-wrap"]}>
              {reply.content}<span class={["animate-pulse"]}>▍</span>
            </Bubble.Content>
          </Bubble.Root>
        {/if}

        {#if reply.memoryLabels !== undefined && reply.memoryLabels.length > 0}
          <Marker.Root variant="separator">
            <Marker.Icon><RiBrainLine /></Marker.Icon>
            <Marker.Content>
              已写入记忆 · {reply.memoryLabels.join(" / ")}
            </Marker.Content>
          </Marker.Root>
        {/if}

        {#if reply.errorMessage !== undefined}
          <Alert.Root variant="destructive">
            <Alert.Title>回复生成中断</Alert.Title>
            <Alert.Description>{reply.errorMessage}</Alert.Description>
          </Alert.Root>
        {/if}

        <div class={["flex", "items-center", "gap-1"]}>
          <Button
            variant="ghost"
            size="sm"
            disabled={reply.errorMessage !== undefined}
            onclick={onStop}
          >
            <RiStopCircleLine />
            停止
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={reply.errorMessage === undefined}
            onclick={onRetry}
          >
            <RiRefreshLine />
            重试
          </Button>
          <Button variant="ghost" size="sm" disabled title="待后端提供采纳接口">
            <RiCheckLine />
            采纳为简历修改
          </Button>
        </div>
      </div>
    </Message.Content>
  </Message.Root>
{/if}
