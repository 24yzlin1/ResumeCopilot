<script lang="ts">
  import { RiAddLine, RiSendPlane2Line, RiStopLine } from "remixicon-svelte";
  import { toast } from "svelte-sonner";

  import type { ProfileFileRecord } from "$shared/profile";

  import { Button } from "$lib/components/ui/button";
  import { Spinner } from "$lib/components/ui/spinner";
  import { Textarea } from "$lib/components/ui/textarea";

  import FileCard from "@/common/components/FileCard.svelte";
  import { uploadProfileFile } from "@/common/api/profiles";
  import { resolveRequestError } from "@/common/errors";

  type UploadPhase = "uploading" | "parsing" | "parsed";

  interface UploadEntry {
    key: string;
    file: File;
    phase: UploadPhase;
    record?: ProfileFileRecord;
  }

  const {
    onSend,
    voiceMode = $bindable(false),
    sttText = "",
    streaming = false,
    sending = false,
    placeholder = "输入消息…",
    allowAttachments = true,
    onStop,
  }: {
    onSend: (message: string, files: ProfileFileRecord[]) => void;
    voiceMode?: boolean;
    sttText?: string;
    streaming?: boolean;
    sending?: boolean;
    placeholder?: string;
    allowAttachments?: boolean;
    onStop?: () => void;
  } = $props();

  let message = $state("");
  let entries = $state<UploadEntry[]>([]);
  let fileInput = $state<HTMLInputElement | null>(null);

  // Plain variable, not $state, so the effect does not depend on it.
  let appliedSttText = "";

  const uploading = $derived(
    allowAttachments && entries.some((entry) => entry.phase !== "parsed"),
  );
  const canSend = $derived(message.trim().length > 0 && !uploading && !sending);

  // Apply each new STT value once. E decides whether sttText is a delta or a
  // full transcript; this guard only skips repeated identical values.
  $effect(() => {
    if (voiceMode && sttText.length > 0 && sttText !== appliedSttText) {
      message = `${message} ${sttText}`.trim();
      appliedSttText = sttText;
    }
  });

  function patchEntry(key: string, patch: Partial<UploadEntry>): void {
    const index = entries.findIndex((item) => item.key === key);

    if (index >= 0) {
      Object.assign(entries[index], patch);
    }
  }

  async function uploadEntry(key: string, file: File): Promise<void> {
    patchEntry(key, { phase: "uploading" });

    try {
      const record = await uploadProfileFile(file);
      patchEntry(key, { phase: "parsing", record });
      // The upload endpoint extracts text before responding, so a returned
      // record means server-side parsing has already finished.
      patchEntry(key, { phase: "parsed" });
    } catch (error) {
      toast.error(resolveRequestError(error));
      removeFile(key);
    }
  }

  function addFiles(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;

    if (input.files !== null) {
      for (const file of Array.from(input.files)) {
        const entry: UploadEntry = {
          key: crypto.randomUUID(),
          file,
          phase: "uploading",
        };

        entries.push(entry);
        void uploadEntry(entry.key, file);
      }
    }

    input.value = "";
  }

  function removeFile(key: string): void {
    entries = entries.filter((entry) => entry.key !== key);
  }

  function send(): void {
    if (streaming || sending || !canSend) {
      return;
    }

    const files = allowAttachments
      ? entries.flatMap((entry) =>
          entry.phase === "parsed" && entry.record !== undefined
            ? [entry.record]
            : [],
        )
      : [];

    onSend(message.trim(), files);
    message = "";
    entries = [];
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  }
</script>

<section
  class={[
    "bg-background/80",
    "backdrop-blur-xs",
    "sticky",
    "bottom-0",
    "z-9",
    "py-3",
  ]}
>
  <div class={["mx-auto", "flex", "w-full", "max-w-2xl", "flex-col", "gap-2"]}>
    {#if allowAttachments && entries.length > 0}
      <div class={["flex", "flex-wrap", "gap-2", "px-6"]}>
        {#each entries as entry (entry.key)}
          <FileCard
            name={entry.file.name}
            sizeBytes={entry.file.size}
            state={entry.phase === "parsed" ? "ready" : "loading"}
            onRemove={() => removeFile(entry.key)}
          />
        {/each}
      </div>
    {/if}

    <div class={["flex", "items-center", "gap-2", "px-6"]}>
      {#if allowAttachments}
        <input
          bind:this={fileInput}
          id="composer-files"
          name="files"
          class={["hidden"]}
          type="file"
          multiple
          onchange={addFiles}
        />
        <Button
          variant="secondary"
          size="icon"
          aria-label="添加附件"
          title="添加附件"
          onclick={() => fileInput?.click()}
        >
          <RiAddLine />
        </Button>
      {/if}
      <Textarea
        id="composer-message"
        name="message"
        class={["min-h-9"]}
        {placeholder}
        bind:value={message}
        rows={1}
        onkeydown={handleKeydown}
      />
      {#if streaming}
        <Button
          size="icon"
          aria-label="停止输出"
          title="停止输出"
          onclick={() => onStop?.()}
        >
          <RiStopLine />
        </Button>
      {:else}
        <Button
          size="icon"
          aria-label={sending ? "发送中" : "发送"}
          title={sending ? "发送中" : "发送"}
          disabled={!canSend}
          onclick={send}
        >
          {#if sending}
            <Spinner />
          {:else}
            <RiSendPlane2Line />
          {/if}
        </Button>
      {/if}
    </div>
  </div>
</section>
