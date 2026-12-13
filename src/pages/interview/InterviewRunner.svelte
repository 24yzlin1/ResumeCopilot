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
  }

  const { record = null }: { record?: InterviewRecord | null } = $props();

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

    return entries;
  });
</script>

<div class={["flex", "flex-col", "gap-6"]}>
  <InterviewCamera />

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
                <RiRobot2Line class={["size-4"]} />
              </Avatar.Fallback>
            </Avatar.Root>
          {/if}
        </Message.Avatar>
        <Message.Content>
          <Bubble.Root variant={message.role === "user" ? "default" : "muted"}>
            <Bubble.Content class={["whitespace-pre-wrap"]}>
              {message.content}
            </Bubble.Content>
          </Bubble.Root>
        </Message.Content>
      </Message.Root>
    {/each}
  </Message.Group>
</div>

<!-- TODO(owner C): question generation, structured scoring and scoring state. -->
<!-- TODO(owner E): load the run record, STT/TTS input and auto-scroll. -->
