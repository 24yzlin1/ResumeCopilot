<script lang="ts">
  import { tick } from "svelte";
  import { RiChatOffLine, RiRefreshLine, RiRobot2Line } from "remixicon-svelte";
  import { push, router } from "svelte-spa-router";
  import { toast } from "svelte-sonner";

  import type {
    ChatFileAttachment,
    ChatStreamEvent,
    PendingReplyState,
  } from "$shared/chat";
  import type { ProfileFileRecord } from "$shared/profile";
  import { createChat, getChat } from "@/common/api/chats";
  import {
    regenerateChatReply,
    streamChatReply,
  } from "@/common/api/chat-stream";
  import { profileFileDownloadUrl } from "@/common/api/profiles";
  import type { ChatMessage } from "@/common/api/types";
  import { conversations } from "@/common/stores/conversations.svelte";
  import { profileStore } from "@/common/stores/profile.svelte";
  import { resolveErrorMessage, resolveRequestError } from "@/common/errors";
  import * as Avatar from "$lib/components/ui/avatar";
  import * as Bubble from "$lib/components/ui/bubble";
  import { Button } from "$lib/components/ui/button";
  import * as Empty from "$lib/components/ui/empty";
  import * as Message from "$lib/components/ui/message";
  import * as Tabs from "$lib/components/ui/tabs";

  import FileCard from "@/common/components/FileCard.svelte";
  import * as Page from "@/common/components/page";
  import Composer from "@/common/components/Composer.svelte";
  import Markdown from "@/common/components/Markdown.svelte";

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
  let pendingReply = $state<PendingReplyState | null>(null);
  let loadError = $state<string | null>(null);
  let messagesViewport = $state<HTMLElement | null>(null);
  let abortController: AbortController | undefined;
  let loadedChatId: string | undefined;
  let scrollQueued = false;

  function resolveGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return "早上好";
    if (hour < 18) return "下午好";
    return "晚上好";
  }

  const greeting = resolveGreeting();

  const activeTab = $derived.by((): ChatTab => {
    if (router.location.endsWith("/trace")) return "trace";
    if (router.location.endsWith("/stats")) return "stats";
    return "chat";
  });

  // Reload when the conversation itself changes. Leaving a conversation mid
  // stream aborts its request and drops its pending reply so old output can
  // never land in the next conversation's view.
  $effect(() => {
    const currentChatId = chatId;
    if (currentChatId === loadedChatId) {
      return;
    }
    loadedChatId = currentChatId;

    abortController?.abort();
    abortController = undefined;
    pendingReply = null;
    loadError = null;
    messages = [];

    if (currentChatId === undefined) {
      return;
    }

    let active = true;
    void getChat(currentChatId)
      .then((chat) => {
        if (!active) {
          return;
        }

        messages = chat.messages;
        loadError = null;
        void scrollToBottom();

        const pending = conversations.pendingSend;
        if (pending !== null && pending.chatId === currentChatId) {
          conversations.pendingSend = null;
          void runStream(currentChatId, pending.message, pending.fileIds);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          messages = [];
          loadError = resolveRequestError(error);
        }
      });

    return () => {
      active = false;
    };
  });

  async function scrollToMessage(messageId: string): Promise<void> {
    await tick();

    if (messagesViewport === null) {
      return;
    }

    const element = messagesViewport.querySelector<HTMLElement>(
      `#message-${messageId}`,
    );

    if (element === null) {
      return;
    }

    const viewportTop = messagesViewport.getBoundingClientRect().top;
    const elementTop = element.getBoundingClientRect().top;
    const targetTop = messagesViewport.scrollTop + (elementTop - viewportTop);

    messagesViewport.scrollTo({ top: targetTop, behavior: "smooth" });
  }

  async function scrollToBottom(): Promise<void> {
    if (scrollQueued) {
      return;
    }

    scrollQueued = true;
    await tick();
    scrollQueued = false;

    if (messagesViewport === null) {
      return;
    }

    messagesViewport.scrollTop = messagesViewport.scrollHeight;
  }

  $effect(() => {
    const reply = pendingReply;

    if (reply !== null) {
      void reply.toolCalls.length;
      void reply.memoryLabels?.length;

      if (reply.toolCalls.length > 0) {
        void scrollToBottom();
      }
      return;
    }

    const last = messages.at(-1);
    if (last?.role === "assistant") {
      void scrollToBottom();
    }
  });

  function handleTabChange(value: string): void {
    if (chatId === undefined) return;
    if (value === "trace") return void push(`/chat/${chatId}/trace`);
    if (value === "stats") return void push(`/chat/${chatId}/stats`);
    void push(`/chat/${chatId}`);
  }

  function localMessage(
    role: ChatMessage["role"],
    content: string,
    files?: ChatFileAttachment[],
  ): ChatMessage {
    return {
      id: crypto.randomUUID(),
      role,
      content,
      createdAt: new Date().toISOString(),
      ...(files !== undefined && files.length > 0 ? { files } : {}),
    };
  }

  function toLocalAttachments(
    files: ProfileFileRecord[],
  ): ChatFileAttachment[] {
    return files.map((file) => ({
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    }));
  }

  function finalizePendingReply(): void {
    const reply = pendingReply;

    if (reply === null) {
      return;
    }

    if (reply.content.trim().length > 0) {
      messages = [...messages, localMessage("assistant", reply.content)];
    }

    pendingReply = null;
  }

  function applyEvent(
    event: ChatStreamEvent,
    controller: AbortController,
    targetChatId: string,
  ): void {
    // Ignore frames from a stream that was stopped, superseded, or belongs to
    // a conversation that is no longer on screen.
    if (
      abortController !== controller ||
      controller.signal.aborted ||
      loadedChatId !== targetChatId
    ) {
      return;
    }

    const reply = pendingReply;
    if (reply === null) {
      return;
    }

    switch (event.event) {
      case "text-delta":
        reply.content += event.data.text;
        reply.statusLine = "正在生成回复…";
        break;
      case "tool-call":
        reply.toolCalls.push({
          id: event.data.id,
          name: event.data.name,
          input: event.data.input,
          output: undefined,
          status: "running",
          startedAt: Date.now(),
        });
        reply.statusLine = `正在调用 ${event.data.name}…`;
        break;
      case "tool-result": {
        const call = reply.toolCalls.find((item) => item.id === event.data.id);
        if (call !== undefined) {
          call.output = event.data.output;
          call.durationMilliseconds = event.data.durationMilliseconds;
          call.status = event.data.status;
          call.errorMessage = event.data.errorMessage;
        }
        if (event.data.status === "error") {
          toast.error(
            resolveRequestError(event.data.errorMessage ?? "工具调用失败"),
          );
        }
        break;
      }
      case "memory-write":
        reply.memoryLabels = event.data.labels;
        break;
      case "done":
        messages = [
          ...messages,
          localMessage("assistant", event.data.content, event.data.files),
        ];
        pendingReply = null;
        break;
      case "error": {
        const message = resolveErrorMessage(
          event.data.code,
          event.data.message,
        );
        toast.error(message);
        finalizePendingReply();
        break;
      }
    }
  }

  async function runStream(
    targetChatId: string,
    message: string,
    fileIds: string[] = [],
    localFiles: ChatFileAttachment[] = [],
  ): Promise<void> {
    abortController?.abort();
    const controller = new AbortController();
    abortController = controller;

    // The stream route persists both sides, so only mirror the user bubble
    // locally when it is not already the freshly created opening message.
    const last = messages.at(-1);
    let userMessageId: string;

    if (last?.role === "user" && last.content === message) {
      userMessageId = last.id;
    } else {
      const userMessage = localMessage("user", message, localFiles);
      userMessageId = userMessage.id;
      messages = [...messages, userMessage];
    }

    void scrollToMessage(userMessageId);

    pendingReply = {
      content: "",
      toolCalls: [],
      statusLine: "正在连接…",
      startedAt: Date.now(),
    };

    const onEvent = (event: ChatStreamEvent): void => {
      applyEvent(event, controller, targetChatId);
    };

    try {
      await streamChatReply({
        chatId: targetChatId,
        message,
        fileIds,
        signal: controller.signal,
        onEvent,
      });

      if (abortController === controller && pendingReply !== null) {
        finalizePendingReply();
      }
    } catch (error) {
      if (abortController === controller && !controller.signal.aborted) {
        toast.error(resolveRequestError(error));
        finalizePendingReply();
      }
    } finally {
      if (abortController === controller) {
        abortController = undefined;
      }
    }
  }

  // Re-run the last round. The server drops the trailing assistant reply
  // (and its trace / usage lines), so mirror that removal locally before
  // streaming; all six events are handled by the same applyEvent.
  async function handleRegenerate(): Promise<void> {
    if (chatId === undefined || pendingReply !== null) {
      return;
    }

    const targetChatId = chatId;
    const last = messages.at(-1);
    if (last === undefined || last.role !== "assistant") {
      return;
    }

    messages = messages.slice(0, -1);

    abortController?.abort();
    const controller = new AbortController();
    abortController = controller;

    pendingReply = {
      content: "",
      toolCalls: [],
      statusLine: "正在重新生成…",
      startedAt: Date.now(),
    };

    const onEvent = (event: ChatStreamEvent): void => {
      applyEvent(event, controller, targetChatId);
    };

    try {
      await regenerateChatReply({
        chatId: targetChatId,
        signal: controller.signal,
        onEvent,
      });

      if (abortController === controller && pendingReply !== null) {
        finalizePendingReply();
      }
    } catch (error) {
      if (abortController === controller && !controller.signal.aborted) {
        toast.error(resolveRequestError(error));
        finalizePendingReply();
      }
    } finally {
      if (abortController === controller) {
        abortController = undefined;
      }
    }
  }

  async function handleSend(
    message: string,
    files: ProfileFileRecord[] = [],
  ): Promise<void> {
    if (message.length === 0) {
      return;
    }

    const fileIds = files.map((file) => file.id);
    const localFiles = toLocalAttachments(files);
    let targetChatId = chatId;

    if (targetChatId === undefined) {
      const chat = await createChat(message, fileIds).catch(() => undefined);
      if (chat === undefined) {
        return;
      }
      conversations.upsert(chat);
      messages = chat.messages;
      conversations.pendingSend = { chatId: chat.id, message, fileIds };
      await push(`/chat/${chat.id}`);
      return;
    }

    await runStream(targetChatId, message, fileIds, localFiles);
  }

  function stopStream(): void {
    abortController?.abort();
    abortController = undefined;
    finalizePendingReply();
  }
</script>

<Page.Root>
  {#if chatId !== undefined && loadError === null}
    <Page.Header>
      {#snippet title()}
        <Tabs.Root value={activeTab} onValueChange={handleTabChange}>
          <Tabs.List>
            <Tabs.Trigger value="chat">对话</Tabs.Trigger>
            <Tabs.Trigger value="trace">轨迹</Tabs.Trigger>
            <Tabs.Trigger value="stats">统计</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
      {/snippet}
    </Page.Header>
  {/if}

  <Page.Body bind:ref={messagesViewport}>
    {#if chatId === undefined}
      <Page.Container class={["gap-2", "pt-16"]}>
        <h1 class={["text-2xl", "font-semibold"]}>接下来想做什么？</h1>
        <p class={["text-muted-foreground", "text-sm"]}>
          {displayName}，{greeting}。今天想从哪份简历开始？先把目标岗位聊清楚，剩下的慢慢来。
        </p>
      </Page.Container>
    {:else if loadError !== null}
      <Page.Container class={["justify-center", "py-16"]}>
        <Empty.Root class={["border-none"]}>
          <Empty.Media variant="icon">
            <RiChatOffLine class="size-5" />
          </Empty.Media>
          <Empty.Title>{loadError}</Empty.Title>
          <Empty.Description>
            请检查链接是否正确，或返回首页重新开始一段对话。
          </Empty.Description>
          <Empty.Content>
            <Button
              variant="outline"
              size="sm"
              onclick={() => void push("/")}
            >
              返回首页
            </Button>
          </Empty.Content>
        </Empty.Root>
      </Page.Container>
    {:else if activeTab === "trace"}
      <Page.Container>
        <TraceTab {chatId} />
      </Page.Container>
    {:else if activeTab === "stats"}
      <Page.Container>
        <StatsTab {chatId} />
      </Page.Container>
    {:else}
      <Page.Container class={["gap-4", "py-8"]}>
        <Message.Group class={["flex", "flex-col", "gap-4"]}>
          {#each messages as entry, index (entry.id)}
            <Message.Root
              align={entry.role === "user" ? "end" : "start"}
              id={`message-${entry.id}`}
            >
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
                {#if entry.role === "user" || entry.content.trim().length > 0}
                  <Bubble.Root
                    variant={entry.role === "user" ? "default" : "muted"}
                  >
                    {#if entry.role === "assistant"}
                      <Bubble.Content>
                        <Markdown markdown={entry.content} />
                      </Bubble.Content>
                    {:else}
                      <Bubble.Content class={["whitespace-pre-wrap"]}>
                        {entry.content}
                      </Bubble.Content>
                    {/if}
                  </Bubble.Root>
                {/if}
                {#if entry.files !== undefined && entry.files.length > 0}
                  <div
                    data-slot="chat-files"
                    class={["flex", "flex-wrap", "gap-2"]}
                  >
                    {#each entry.files as file (file.id)}
                      <FileCard
                        name={file.name}
                        sizeBytes={file.sizeBytes}
                        href={profileFileDownloadUrl(file.id)}
                      />
                    {/each}
                  </div>
                {/if}
                {#if entry.role === "assistant" && index === messages.length - 1 && pendingReply === null}
                  <div class={["flex", "justify-start"]}>
                    <Button
                      variant="ghost"
                      size="xs"
                      aria-label="重新生成回复"
                      title="重新生成回复"
                      onclick={handleRegenerate}
                    >
                      <RiRefreshLine class="size-4" />
                      重新生成
                    </Button>
                  </div>
                {/if}
              </Message.Content>
            </Message.Root>
          {/each}
          {#if pendingReply !== null}
            <PendingReply
              reply={pendingReply}
              onReveal={() => {
                void scrollToBottom();
              }}
            />
          {/if}
        </Message.Group>
      </Page.Container>
    {/if}
  </Page.Body>

  {#if chatId === undefined || (loadError === null && activeTab === "chat")}
    <Composer
      onSend={handleSend}
      streaming={pendingReply !== null}
      onStop={stopStream}
      placeholder="发消息，和助手聊聊简历与岗位"
    />
  {/if}
</Page.Root>
