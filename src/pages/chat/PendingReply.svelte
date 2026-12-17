<script lang="ts">
  import { onMount } from "svelte";
  import type { PendingReplyState } from "$shared/chat";
  import { RiBrainLine, RiRobot2Line } from "remixicon-svelte";

  import Markdown from "@/common/components/Markdown.svelte";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Bubble from "$lib/components/ui/bubble";
  import * as Marker from "$lib/components/ui/marker";
  import * as Message from "$lib/components/ui/message";
  import { Spinner } from "$lib/components/ui/spinner";

  import TraceList from "./TraceList.svelte";

  const {
    reply,
    onReveal,
  }: {
    reply: PendingReplyState | null;
    onReveal?: () => void;
  } = $props();

  const targetContent = $derived(reply?.content ?? "");
  let visibleLength = $state(0);
  const visibleContent = $derived(
    targetContent.slice(0, Math.floor(visibleLength)),
  );
  const isRevealing = $derived(visibleLength < targetContent.length);

  $effect(() => {
    const length = visibleContent.length;

    if (length > 0) {
      onReveal?.();
    }
  });

  onMount(() => {
    let frameId = 0;
    let lastTime = performance.now();

    const step = (now: number): void => {
      const elapsed = Math.min(now - lastTime, 100) / 1000;
      lastTime = now;
      const targetLength = targetContent.length;

      if (visibleLength < targetLength) {
        const remaining = targetLength - visibleLength;
        const speed = 36 + Math.min(remaining * 2.5, 220);
        visibleLength = Math.min(targetLength, visibleLength + elapsed * speed);
      } else if (visibleLength > targetLength) {
        visibleLength = targetLength;
      }

      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  });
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
          <Spinner class={["size-3"]} />
          <span>{reply.statusLine}</span>
        </div>

        <TraceList toolCalls={reply.toolCalls} />

        {#if visibleContent.length > 0}
          <Bubble.Root variant="muted">
            <Bubble.Content>
              <Markdown markdown={visibleContent} streaming={isRevealing} />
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
      </div>
    </Message.Content>
  </Message.Root>
{/if}
