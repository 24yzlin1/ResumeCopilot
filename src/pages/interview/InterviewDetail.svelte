<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    RiMic2Line,
    RiPictureInPictureExitLine,
    RiPictureInPictureLine,
    RiVolumeDownLine,
    RiVolumeMuteLine,
    RiVolumeUpLine,
  } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import type { InterviewRecord } from "$shared/interview";
  import {
    endInterview,
    getInterview,
    submitAnswer,
  } from "@/common/api/interviews";
  import { getConfig } from "@/common/api/config";
  import { resolveRequestError } from "@/common/errors";
  import Composer from "@/common/components/Composer.svelte";
  import { createSpeechRecognizer } from "@/common/media/speech-to-text";
  import { speak, stopSpeaking } from "@/common/media/text-to-speech";
  import { fireConfettiBurst } from "@/common/utils/confetti";
  import * as Page from "@/common/components/page";
  import * as Panel from "@/common/components/panel";
  import { Button } from "$lib/components/ui/button";
  import * as Message from "$lib/components/ui/message";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import * as Tabs from "$lib/components/ui/tabs";

  import InterviewReview from "./InterviewReview.svelte";
  import InterviewRunner from "./InterviewRunner.svelte";

  type ResultTab = "summary" | "answers";

  const {
    params,
  }: {
    params?: Record<string, string> | null;
  } = $props();

  const interviewId = $derived(params?.interviewId);

  let record = $state<InterviewRecord | null>(null);
  let loading = $state(true);
  let autoPlay = $state(false);
  let playingText = $state<string | null>(null);
  let cameraFloating = $state(false);
  let activeResultTab = $state<ResultTab>("summary");
  let voiceMode = $state(false);
  let sttText = $state("");
  let submitting = $state(false);
  let ending = $state(false);
  let pendingAnswer = $state<string | null>(null);
  let speechLanguage = $state("zh-CN");
  let ttsEnabled = $state(false);
  let loadedId: string | undefined;
  let recognizer: ReturnType<typeof createSpeechRecognizer> | undefined;
  let speechToken = 0;
  let lastAutoQuestion: string | null = null;

  const isFinished = $derived(
    record?.status === "done" || record?.status === "aborted",
  );

  const currentQuestion = $derived.by((): string => {
    const steps = record?.steps ?? [];

    for (const step of steps) {
      if (step.question.length > 0 && step.transcript === undefined) {
        return step.question;
      }
    }

    const lastAsked = steps.filter((step) => step.question.length > 0).at(-1);

    return lastAsked?.question ?? "";
  });

  $effect(() => {
    void loadSettings();
  });

  async function loadSettings(): Promise<void> {
    try {
      const config = await getConfig();
      speechLanguage = config.speechToTextLanguage || "zh-CN";
      ttsEnabled = config.textToSpeechEnabled;
      autoPlay = config.textToSpeechEnabled;
    } catch {
      // Keep the default language when settings cannot be loaded.
    }
  }

  $effect(() => {
    const nextId = interviewId;
    if (nextId === undefined || nextId === loadedId) {
      return;
    }

    loadedId = nextId;
    void loadRecord(nextId);
  });

  function stopQuestionSpeech(): void {
    speechToken += 1;
    stopSpeaking();
    playingText = null;
  }

  function speakQuestion(text: string): void {
    if (text.trim().length === 0) {
      return;
    }

    speechToken += 1;
    const token = speechToken;
    playingText = text;
    speak(text, speechLanguage, () => {
      if (speechToken === token) {
        playingText = null;
      }
    });
  }

  function celebrateIfFinished(nextRecord: InterviewRecord | null): void {
    if (nextRecord?.status === "done") {
      fireConfettiBurst();
    }
  }

  function stopAllMedia(): void {
    stopQuestionSpeech();
    recognizer?.stop();
    voiceMode = false;
  }

  async function loadRecord(nextId: string): Promise<void> {
    loading = true;

    try {
      record = await getInterview(nextId);
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      loading = false;
    }
  }

  function toggleAutoPlay(): void {
    if (!autoPlay && !ttsEnabled) {
      toast.error("语音合成已在设置中关闭");

      return;
    }

    autoPlay = !autoPlay;

    if (!autoPlay) {
      stopQuestionSpeech();
    } else {
      lastAutoQuestion = null;
    }
  }

  function playQuestion(text: string): void {
    if (text.trim().length === 0) {
      return;
    }

    if (!ttsEnabled) {
      toast.error("语音合成已在设置中关闭");

      return;
    }

    if (playingText === text) {
      stopQuestionSpeech();

      return;
    }

    speakQuestion(text);
  }

  $effect(() => {
    const question = currentQuestion;

    if (!autoPlay || !ttsEnabled || isFinished || ending) {
      return;
    }

    if (question.trim().length === 0) {
      return;
    }

    if (question === lastAutoQuestion) {
      return;
    }

    lastAutoQuestion = question;
    speakQuestion(question);
  });

  function toggleVoiceMode(): void {
    if (voiceMode) {
      recognizer?.stop();
      voiceMode = false;

      return;
    }

    if (recognizer === undefined) {
      recognizer = createSpeechRecognizer({
        language: speechLanguage,
        onTranscript(result) {
          if (result.isFinal) {
            sttText = result.transcript;
          }
        },
        onError(message) {
          voiceMode = false;
          toast.error(message);
        },
      });
    }

    voiceMode = true;
    recognizer.start();
  }

  async function handleAnswer(message: string): Promise<void> {
    if (interviewId === undefined || submitting || isFinished) {
      return;
    }

    submitting = true;
    pendingAnswer = message;

    try {
      const nextRecord = await submitAnswer(interviewId, message);
      record = nextRecord;
      sttText = "";
      celebrateIfFinished(nextRecord);
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      pendingAnswer = null;
      submitting = false;
    }
  }

  async function finishInterview(): Promise<void> {
    if (interviewId === undefined || submitting || ending || isFinished) {
      return;
    }

    stopAllMedia();
    ending = true;

    try {
      const nextRecord = await endInterview(interviewId);
      record = nextRecord;
      celebrateIfFinished(nextRecord);
    } catch (error) {
      toast.error(resolveRequestError(error));
    } finally {
      ending = false;
    }
  }

  onDestroy(() => {
    stopAllMedia();
  });
</script>

<Page.Root>
  <Page.Header>
    {#snippet title()}
      {#if loading}
        <Skeleton class={["h-4", "w-24"]} />
      {:else if isFinished}
        <Tabs.Root
          value={activeResultTab}
          onValueChange={(value) => {
            activeResultTab = value === "answers" ? "answers" : "summary";
          }}
        >
          <Tabs.List>
            <Tabs.Trigger value="summary">分数评价</Tabs.Trigger>
            <Tabs.Trigger value="answers">回答记录</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
      {:else if ending}
        <Skeleton class={["h-9", "w-44", "rounded-full"]} />
      {:else}
        {record?.targetRole ?? "模拟面试"}
      {/if}
    {/snippet}
    {#snippet actions()}
      {#if record !== null && !isFinished && !ending}
        <Button
          variant={autoPlay ? "default" : "secondary"}
          size="icon-sm"
          aria-label={autoPlay ? "关闭题目自动播放" : "开启题目自动播放"}
          title={autoPlay ? "关闭题目自动播放" : "开启题目自动播放"}
          onclick={toggleAutoPlay}
        >
          {#if autoPlay}
            <RiVolumeUpLine class="size-4" />
          {:else}
            <RiVolumeMuteLine class="size-4" />
          {/if}
        </Button>
        <Button
          variant={voiceMode ? "default" : "secondary"}
          size="icon-sm"
          aria-label={voiceMode ? "关闭语音模式" : "开启语音模式"}
          title={voiceMode ? "关闭语音模式" : "开启语音模式"}
          onclick={toggleVoiceMode}
        >
          <RiMic2Line class="size-4" />
        </Button>
        <Button
          variant={cameraFloating ? "default" : "secondary"}
          size="icon-sm"
          aria-label={cameraFloating ? "退出悬浮窗" : "切换为悬浮窗"}
          title={cameraFloating ? "退出悬浮窗" : "切换为悬浮窗"}
          onclick={() => {
            cameraFloating = !cameraFloating;
          }}
        >
          {#if cameraFloating}
            <RiPictureInPictureExitLine class="size-4" />
          {:else}
            <RiPictureInPictureLine class="size-4" />
          {/if}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onclick={() => void finishInterview()}
        >
          结束面试
        </Button>
      {/if}
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container size="2xl">
      {#if loading}
        <!-- TODO: 恢复加载面试记录时的加载文字 -->
        <div class={["flex", "flex-col", "gap-6"]}>
          <div
            class={[
              "sticky",
              "top-0",
              "z-20",
              "-mx-6",
              "bg-background",
              "px-6",
              "py-3",
            ]}
          >
            <Skeleton class={["aspect-video", "w-full", "rounded-2xl"]} />
          </div>
          <Message.Group class={["flex", "flex-col", "gap-4"]}>
            <Message.Root align="start">
              <Message.Avatar>
                <Skeleton class={["size-8", "rounded-full"]} />
              </Message.Avatar>
              <Message.Content class={["gap-2"]}>
                <Skeleton
                  class={["h-20", "w-full", "max-w-xl", "rounded-3xl"]}
                />
                <Skeleton class={["h-6", "w-20", "rounded-full"]} />
              </Message.Content>
            </Message.Root>
            <Message.Root align="end">
              <Message.Avatar>
                <Skeleton class={["size-8", "rounded-full"]} />
              </Message.Avatar>
              <Message.Content>
                <Skeleton
                  class={["h-10", "w-1/2", "self-end", "rounded-3xl"]}
                />
              </Message.Content>
            </Message.Root>
          </Message.Group>
        </div>
        <div class={["flex", "items-center", "gap-2"]}>
          <Skeleton class={["size-4", "rounded-full"]} />
          <Skeleton class={["h-3", "w-56"]} />
        </div>
      {:else if record === null}
        <p class={["text-sm", "text-muted-foreground"]}>面试记录不存在</p>
      {:else if isFinished}
        <InterviewReview {record} activeTab={activeResultTab} />
      {:else if ending}
        <!-- TODO: 恢复生成复盘报告时的加载文字 -->
        <div class={["flex", "flex-col", "gap-6"]}>
          <Panel.Root>
            <Panel.Content>
              <div
                class={[
                  "flex",
                  "flex-col",
                  "items-center",
                  "gap-4",
                  "sm:flex-row",
                  "sm:gap-6",
                ]}
              >
                <Skeleton
                  class={[
                    "aspect-[35/24]",
                    "w-full",
                    "max-w-60",
                    "shrink-0",
                    "bg-muted-foreground/15",
                  ]}
                />
                <div
                  class={[
                    "flex",
                    "flex-col",
                    "items-center",
                    "gap-2",
                    "sm:items-start",
                  ]}
                >
                  <Skeleton
                    class={["h-10", "w-24", "bg-muted-foreground/15"]}
                  />
                  <Skeleton
                    class={[
                      "h-5",
                      "w-20",
                      "rounded-full",
                      "bg-muted-foreground/15",
                    ]}
                  />
                </div>
              </div>
            </Panel.Content>
          </Panel.Root>
          <section class={["flex", "flex-col", "gap-3"]}>
            <div class={["flex", "flex-col", "gap-2"]}>
              <Skeleton class={["h-4", "w-full"]} />
              <Skeleton class={["h-4", "w-11/12"]} />
              <Skeleton class={["h-4", "w-4/5"]} />
            </div>
            <div class={["flex", "flex-col", "gap-2"]}>
              <Skeleton class={["h-4", "w-11/12"]} />
              <Skeleton class={["h-4", "w-3/4"]} />
            </div>
          </section>
        </div>
      {:else}
        <InterviewRunner
          {record}
          {pendingAnswer}
          {cameraFloating}
          playingQuestion={playingText}
          onPlayQuestion={playQuestion}
        />
        <div
          class={[
            "flex",
            "items-center",
            "gap-2",
            "text-xs",
            "text-muted-foreground",
          ]}
        >
          <RiVolumeDownLine class="size-4" />
          {voiceMode
            ? "语音输入已开启，说出答案后点发送"
            : "可切换语音模式或直接用键盘作答"}
        </div>
      {/if}
    </Page.Container>
  </Page.Body>
</Page.Root>

{#if !isFinished && !ending}
  <Composer
    onSend={(message: string) => void handleAnswer(message)}
    bind:voiceMode
    {sttText}
    sending={submitting}
    placeholder="输入你的回答…"
    allowAttachments={false}
  />
{/if}
