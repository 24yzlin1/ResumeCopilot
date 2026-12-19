<script lang="ts">
  import { RiPauseLine, RiPlayLine, RiRobot2Line } from "remixicon-svelte";

  import type { InterviewRecord } from "$shared/interview";
  import { profileStore } from "@/common/stores/profile.svelte";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Bubble from "$lib/components/ui/bubble";
  import { Button } from "$lib/components/ui/button";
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
    cameraFloating = false,
    playingQuestion = null,
    onPlayQuestion,
  }: {
    record?: InterviewRecord | null;
    pendingAnswer?: string | null;
    cameraFloating?: boolean;
    playingQuestion?: string | null;
    onPlayQuestion?: (question: string) => void;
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

  $effect(() => {
    // Depend on the whole list so new messages and pending-state swaps both scroll.
    const currentMessages = messages;
    void currentMessages;
    bottomAnchor?.scrollIntoView({ block: "end", behavior: "smooth" });
  });
</script>

<div class={["flex", "flex-col", "gap-6"]}>
  <!-- Sticky keeps the camera pinned while messages scroll; floating takes it out of flow. -->
  <div
    class={cameraFloating
      ? ["h-0"]
      : ["sticky", "top-0", "z-20", "-mx-6", "bg-background", "px-6", "py-3"]}
  >
    <div class={cameraFloating ? "" : ["relative", "aspect-video"]}>
      <InterviewCamera compact={cameraFloating} />
    </div>
  </div>

  <Message.Group class={["flex", "flex-col", "gap-4"]}>
    {#each messages as message (message.id)}
      {@const isPlaying =
        message.role === "assistant" && playingQuestion === message.content}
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
            </Bubble.Content>
          </Bubble.Root>
          {#if message.role === "assistant"}
            <div class={["flex", "justify-start"]}>
              <Button
                variant="ghost"
                size="xs"
                aria-label={isPlaying ? "停止播放" : "播放题目"}
                title={isPlaying ? "停止播放" : "播放题目"}
                onclick={() => onPlayQuestion?.(message.content)}
              >
                {#if isPlaying}
                  <RiPauseLine class="size-4" />
                  停止播放
                {:else}
                  <RiPlayLine class="size-4" />
                  播放题目
                {/if}
              </Button>
            </div>
          {/if}
        </Message.Content>
      </Message.Root>
    {/each}
    <div bind:this={bottomAnchor} aria-hidden="true"></div>
  </Message.Group>
</div>
