<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    RiMic2Line,
    RiPauseCircleLine,
    RiPlayCircleLine,
    RiVolumeDownLine,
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
  import * as Page from "@/common/components/page";
  import { Button } from "$lib/components/ui/button";

  import InterviewReview from "./InterviewReview.svelte";
  import InterviewRunner from "./InterviewRunner.svelte";

  const {
    params,
  }: {
    params?: Record<string, string> | null;
  } = $props();

  const interviewId = $derived(params?.interviewId);

  let record = $state<InterviewRecord | null>(null);
  let loading = $state(true);
  let speaking = $state(false);
  let voiceMode = $state(false);
  let sttText = $state("");
  let submitting = $state(false);
  let ending = $state(false);
  let pendingAnswer = $state<string | null>(null);
  let speechLanguage = $state("zh-CN");
  let ttsEnabled = $state(false);
  let loadedId: string | undefined;
  let recognizer: ReturnType<typeof createSpeechRecognizer> | undefined;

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

  function stopAllMedia(): void {
    stopSpeaking();
    speaking = false;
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

  function togglePlayQuestion(): void {
    if (speaking) {
      stopSpeaking();
      speaking = false;

      return;
    }

    if (!ttsEnabled) {
      toast.error("语音合成已在设置中关闭");

      return;
    }

    if (currentQuestion.length === 0) {
      return;
    }

    speak(currentQuestion, speechLanguage);
    speaking = true;
  }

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
      record = await submitAnswer(interviewId, message);
      sttText = "";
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
      record = await endInterview(interviewId);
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
      {record?.targetRole ?? "模拟面试"}
    {/snippet}
    {#snippet actions()}
      <Button
        variant={speaking ? "default" : "secondary"}
        size="icon-sm"
        aria-label={speaking ? "停止朗读" : "播放题目"}
        title={speaking ? "停止朗读" : "播放题目"}
        onclick={togglePlayQuestion}
      >
        {#if speaking}
          <RiPauseCircleLine class="size-4" />
        {:else}
          <RiPlayCircleLine class="size-4" />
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
      {#if !isFinished}
        <Button
          variant="secondary"
          size="sm"
          disabled={ending}
          onclick={() => void finishInterview()}
        >
          {ending ? "生成复盘中…" : "结束面试"}
        </Button>
      {/if}
    {/snippet}
  </Page.Header>

  <Page.Body>
    <Page.Container size="2xl">
      {#if loading}
        <p class={["text-sm", "text-muted-foreground"]}>正在加载面试…</p>
      {:else if record === null}
        <p class={["text-sm", "text-muted-foreground"]}>面试记录不存在</p>
      {:else if isFinished}
        <InterviewReview {record} />
      {:else if ending}
        <div class={["flex", "flex-col", "items-center", "gap-3", "py-16", "text-center"]}>
          <div class={["size-8", "animate-spin", "rounded-full", "border-2", "border-muted", "border-t-primary"]}></div>
          <p class={["text-sm", "font-medium"]}>正在生成复盘报告…</p>
          <p class={["text-xs", "text-muted-foreground"]}>正在汇总评分与薄弱点，请稍候</p>
        </div>
      {:else}
        <InterviewRunner {record} {pendingAnswer} />
        <div class={["flex", "items-center", "gap-2", "text-xs", "text-muted-foreground"]}>
          <RiVolumeDownLine class="size-4" />
          {voiceMode ? "语音输入已开启，说出答案后点发送" : "可切换语音模式或直接用键盘作答"}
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
  />
{/if}
