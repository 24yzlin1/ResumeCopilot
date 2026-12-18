<script lang="ts">
  import { RiRobot2Line } from "remixicon-svelte";

  import type { InterviewRecord } from "$shared/interview";
  import { profileStore } from "@/common/stores/profile.svelte";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Bubble from "$lib/components/ui/bubble";
  import * as Message from "$lib/components/ui/message";

  import InterviewCamera from "./InterviewCamera.svelte";

  interface RunnerMessage {
    id: string;
    role: "assistant" | "user";
    content: string;
    pending?: boolean;
  }

  const {
    record = null,
    pendingAnswer = null,
  }: {
    record?: InterviewRecord | null;
    pendingAnswer?: string | null;
  } = $props();

  const displayName = $derived(profileStore.profile?.name.trim() || "用户");
  const avatarLetter = $derived.by(() => {
    const characters = Array.from(displayName);

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });

  const messages = $derived.by((): RunnerMessage[] => {
    const entries: RunnerMessage[] = [];

    for (const step of record?.steps ?? []) {
      if (step.status === "pending" || step.question.length === 0) {
        continue;
      }

      entries.push({
        id: `${step.id}-question`,
        role: "assistant",
        content: step.question,
      });

      if (step.transcript !== undefined && step.transcript.length > 0) {
        entries.push({
          id: `${step.id}-answer`,
          role: "user",
          content: step.transcript,
        });
      }
    }

    // Show the sent answer at once while the model is still working.
    if (pendingAnswer !== null && pendingAnswer.trim().length > 0) {
      entries.push({
        id: "pending-answer",
        role: "user",
        content: pendingAnswer,
        pending: true,
      });
    }

    return entries;
  });

  let bottomAnchor = $state<HTMLDivElement | null>(null);
  let cameraSlot = $state<HTMLDivElement | null>(null);
  let compactCamera = $state(false);

  $effect(() => {
    // Depend on the whole list so new messages and pending-state swaps both scroll.
    const currentMessages = messages;
    void currentMessages;
    bottomAnchor?.scrollIntoView({ block: "end", behavior: "smooth" });
  });

  $effect(() => {
    const slot = cameraSlot;

    if (slot === null) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (entry === undefined) {
          return;
        }

        // Only shrink when the camera scrolls above the viewport, never below it.
        compactCamera = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      },
      { threshold: 0 },
    );
    observer.observe(slot);

    return () => observer.disconnect();
  });
</script>

<div class={["flex", "flex-col", "gap-6"]}>
  <!-- The slot keeps its height so shrinking the camera never shifts the message flow. -->
  <div bind:this={cameraSlot} class={["relative", "w-full", "aspect-video"]}>
    <InterviewCamera compact={compactCamera} />
  </div>

  <Message.Group class={["flex", "flex-col", "gap-4"]}>
    {#each messages as message (message.id)}
      <Message.Root align={message.role === "user" ? "end" : "start"}>
        <Message.Avatar>
          {#if message.role === "user"}
            <Avatar.Root>
              <Avatar.Fallback>{avatarLetter}</Avatar.Fallback>
            </Avatar.Root>
          {:else}
            <Avatar.Root>
              <Avatar.Fallback>
                <RiRobot2Line class="size-4" />
              </Avatar.Fallback>
            </Avatar.Root>
          {/if}
        </Message.Avatar>
        <Message.Content>
          <Bubble.Root
            variant={message.role === "user" ? "default" : "muted"}
            class={message.pending ? "opacity-70" : undefined}
          >
            <Bubble.Content class={["whitespace-pre-wrap"]}>
              {message.content}
              {#if message.pending}
                <span class={["ml-2", "text-xs", "opacity-70"]}>发送中…</span>
              {/if}
            </Bubble.Content>
          </Bubble.Root>
        </Message.Content>
      </Message.Root>
    {/each}
    <div bind:this={bottomAnchor} aria-hidden="true"></div>
  </Message.Group>
</div>
