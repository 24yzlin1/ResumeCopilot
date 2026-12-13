<script lang="ts">
  import { RiRobot2Line } from "remixicon-svelte";
  import { push, router } from "svelte-spa-router";

  import type { PendingReplyState } from "$shared/chat";
  import { createChat, getChat, sendChatMessage } from "@/common/api/chats";
  import type { ChatMessage } from "@/common/api/types";
  import { conversations } from "@/common/stores/conversations.svelte";
  import { profileStore } from "@/common/stores/profile.svelte";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Bubble from "$lib/components/ui/bubble";
  import * as Message from "$lib/components/ui/message";
  import * as Tabs from "$lib/components/ui/tabs";

  import Composer from "@/common/components/Composer.svelte";

  import PendingReply from "./PendingReply.svelte";
  import StatsTab from "./StatsTab.svelte";
  import TraceTab from "./TraceTab.svelte";

  type ChatTab = "chat" | "trace" | "stats";

  const { params }: { params?: Record<string, string> | null } = $props();

  const chatId = $derived(params?.chatId);
  const displayName = $derived(profileStore.profile?.name.trim() || "用户");
  const avatarLetter = $derived.by(() => {
    const characters = Array.from(displayName);

    return characters.length > 0 ? characters[0].toUpperCase() : "?";
  });

  let messages = $state<ChatMessage[]>([]);
  // The in-flight reply lives outside `messages` so a partial answer can never
  // pollute the committed conversation list.
  const pendingReply = $state<PendingReplyState | null>(null);
  let abortController: AbortController | undefined;

  function resolveGreeting(): string {
    const hour = new Date().getHours();

    if (hour < 12) {
      return "早上好";
    }

    if (hour < 18) {
      return "下午好";
    }

    return "晚上好";
  }

  const greeting = resolveGreeting();

  const activeTab = $derived.by((): ChatTab => {
    if (router.location.endsWith("/trace")) {
      return "trace";
    }

    if (router.location.endsWith("/stats")) {
      return "stats";
    }

    return "chat";
  });

  $effect(() => {
    const currentChatId = chatId;

    if (currentChatId === undefined) {
      messages = [];
      return;
    }

    let active = true;

    void getChat(currentChatId)
      .then((chat) => {
        if (active) {
          messages = chat.messages;
        }
      })
      .catch(() => {
        if (active) {
          messages = [];
        }
      });

    return () => {
      active = false;
    };
  });

  function handleTabChange(value: string): void {
    if (chatId === undefined) {
      return;
    }

    if (value === "trace") {
      void push(`/chat/${chatId}/trace`);
      return;
    }

    if (value === "stats") {
      void push(`/chat/${chatId}/stats`);
      return;
    }

    void push(`/chat/${chatId}`);
  }

  async function startChat(message: string): Promise<void> {
    const chat = await createChat(message).catch(() => undefined);

    if (chat === undefined) {
      return;
    }

    conversations.upsert(chat);
    await push(`/chat/${chat.id}`);
  }

  async function appendMessage(
    currentChatId: string,
    message: string,
  ): Promise<void> {
    const chatMessage = await sendChatMessage(currentChatId, message).catch(
      () => undefined,
    );

    if (chatMessage === undefined) {
      return;
    }

    messages = [...messages, chatMessage];
  }

  function handleSend(message: string): void {
    if (message.length === 0) {
      return;
    }

    // TODO(owner D): drive pendingReply through streamChatReply and commit the
    // final assistant message on done; keep this controller for the stop button.
    abortController?.abort();
    abortController = undefined;

    if (chatId === undefined) {
      void startChat(message);
      return;
    }

    void appendMessage(chatId, message);
  }
</script>

<div class={["flex", "h-full", "flex-col"]}>
  {#if chatId !== undefined}
    <div class={["flex", "items-center", "justify-end", "px-6", "h-9"]}>
      <Tabs.Root value={activeTab} onValueChange={handleTabChange}>
        <Tabs.List>
          <Tabs.Trigger value="chat">对话</Tabs.Trigger>
          <Tabs.Trigger value="trace">轨迹</Tabs.Trigger>
          <Tabs.Trigger value="stats">统计</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
    </div>
  {/if}

  {#if chatId === undefined}
    <div class={["flex-1", "overflow-y-auto"]}>
      <div
        class={[
          "mx-auto",
          "flex",
          "w-full",
          "max-w-2xl",
          "flex-col",
          "gap-2",
          "px-6",
          "pt-16",
        ]}
      >
        <h1 class={["text-2xl", "font-semibold"]}>接下来想做什么？</h1>
        <p class={["text-muted-foreground", "text-sm"]}>
          {displayName}，{greeting}。今天想从哪份简历开始？先把目标岗位聊清楚，剩下的慢慢来。
        </p>
      </div>
    </div>
    <Composer onSend={handleSend} />
  {:else if activeTab === "trace"}
    <div class={["flex-1", "overflow-y-auto"]}>
      <TraceTab />
    </div>
  {:else if activeTab === "stats"}
    <div class={["flex-1", "overflow-y-auto"]}>
      <StatsTab />
    </div>
  {:else}
    <div class={["flex-1", "overflow-y-auto"]}>
      <Message.Group
        class={[
          "mx-auto",
          "flex",
          "max-w-2xl",
          "flex-col",
          "gap-4",
          "px-6",
          "py-8",
        ]}
      >
        {#each messages as entry (entry.id)}
          <Message.Root align={entry.role === "user" ? "end" : "start"}>
            <Message.Avatar>
              {#if entry.role === "user"}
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
                variant={entry.role === "user" ? "default" : "muted"}
              >
                <Bubble.Content class={["whitespace-pre-wrap"]}>
                  {entry.content}
                </Bubble.Content>
              </Bubble.Root>
            </Message.Content>
          </Message.Root>
        {/each}
        {#if pendingReply !== null}
          <PendingReply reply={pendingReply} />
        {/if}
      </Message.Group>
    </div>
    <Composer onSend={handleSend} />
  {/if}
</div>
