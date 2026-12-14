<script lang="ts">
  import {
    RiAddLine, RiCheckLine, RiCloseLine, RiCodeLine,
    RiFileExcel2Line, RiFileLine, RiFilePdf2Line, RiFilePpt2Line,
    RiFileTextLine, RiFileWordLine, RiFileZipLine, RiImageLine,
    RiRefreshLine, RiSendPlane2Line,
  } from "remixicon-svelte";

  import type { ProfileFileRecord } from "$shared/profile";

  import * as Attachment from "$lib/components/ui/attachment";
  import { Button } from "$lib/components/ui/button";
  import { Spinner } from "$lib/components/ui/spinner";
  import { Textarea } from "$lib/components/ui/textarea";

  import { uploadProfileFile } from "@/common/api/profiles";
  import { resolveRequestError } from "@/common/errors";

  type FileIcon = typeof RiFileLine;
  type UploadPhase = "uploading" | "parsing" | "parsed" | "failed";

  interface UploadEntry {
    key: string;
    file: File;
    phase: UploadPhase;
    error?: string;
    record?: ProfileFileRecord;
  }

  const {
    onSend,
    voiceMode = $bindable(false),
    sttText = "",
  }: {
    onSend: (message: string) => void;
    voiceMode?: boolean;
    sttText?: string;
  } = $props();

  let message = $state("");
  let entries = $state<UploadEntry[]>([]);
  let fileInput = $state<HTMLInputElement | null>(null);

  // Plain variable, not $state, so the effect does not depend on it.
  let appliedSttText = "";

  const canSend = $derived(message.trim().length > 0);

  // Apply each new STT value once. E decides whether sttText is a delta or a
  // full transcript; this guard only skips repeated identical values.
  $effect(() => {
    if (voiceMode && sttText.length > 0 && sttText !== appliedSttText) {
      message = `${message} ${sttText}`.trim();
      appliedSttText = sttText;
    }
  });

  function resolveFileIcon(file: File): FileIcon {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

    switch (extension) {
      case "pdf": return RiFilePdf2Line;
      case "doc":
      case "docx": return RiFileWordLine;
      case "xls":
      case "xlsx":
      case "csv": return RiFileExcel2Line;
      case "ppt":
      case "pptx": return RiFilePpt2Line;
      case "png":
      case "jpg":
      case "jpeg":
      case "gif":
      case "webp":
      case "svg": return RiImageLine;
      case "zip":
      case "rar":
      case "7z": return RiFileZipLine;
      case "md":
      case "txt": return RiFileTextLine;
      case "ts":
      case "js":
      case "json":
      case "svelte":
      case "css":
      case "html":
      case "py":
      case "go": return RiCodeLine;
      default: return RiFileLine;
    }
  }

  function phaseLabel(entry: UploadEntry): string {
    switch (entry.phase) {
      case "uploading": return "上传中";
      case "parsing": return "解析中";
      case "parsed": return "已解析";
      case "failed": return "上传失败";
    }
  }

  function patchEntry(key: string, patch: Partial<UploadEntry>): void {
    const index = entries.findIndex((item) => item.key === key);

    if (index >= 0) {
      Object.assign(entries[index], patch);
    }
  }

  async function uploadEntry(key: string, file: File): Promise<void> {
    patchEntry(key, { phase: "uploading", error: undefined });

    try {
      const record = await uploadProfileFile(file);
      patchEntry(key, { phase: "parsing", record });
      // The upload endpoint extracts text before responding, so a returned
      // record means server-side parsing has already finished.
      patchEntry(key, { phase: "parsed" });
    } catch (error) {
      patchEntry(key, { phase: "failed", error: resolveRequestError(error) });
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

  function retryUpload(entry: UploadEntry): void {
    void uploadEntry(entry.key, entry.file);
  }

  function removeFile(key: string): void {
    entries = entries.filter((entry) => entry.key !== key);
  }

  function send(): void {
    if (!canSend) {
      return;
    }

    onSend(message.trim());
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
    "bg-background/80", "backdrop-blur-xs", "sticky",
    "bottom-0", "z-9", "py-3",
  ]}
>
  <div class={["mx-auto", "flex", "w-full", "max-w-2xl", "flex-col", "gap-2"]}>
    {#if entries.length > 0}
      <Attachment.Group class={["px-6"]}>
        {#each entries as entry (entry.key)}
          {@const Icon = resolveFileIcon(entry.file)}
          <Attachment.Root class={["max-w-52"]}>
            <Attachment.Media>
              {#if entry.phase === "uploading" || entry.phase === "parsing"}
                <Spinner class={["size-5"]} />
              {:else if entry.phase === "parsed"}
                <RiCheckLine class="size-5" />
              {:else}
                <Icon />
              {/if}
            </Attachment.Media>
            <Attachment.Content>
              <Attachment.Title>{entry.file.name}</Attachment.Title>
              <Attachment.Description>
                {#if entry.phase === "failed"}
                  上传失败：{entry.error ?? "请重试"}
                {:else}
                  {phaseLabel(entry)}
                {/if}
              </Attachment.Description>
            </Attachment.Content>
            <Attachment.Actions>
              {#if entry.phase === "failed"}
                <Attachment.Action
                  aria-label="重试上传"
                  title="重试上传"
                  onclick={() => retryUpload(entry)}
                >
                  <RiRefreshLine />
                </Attachment.Action>
              {/if}
              <Attachment.Action
                aria-label="移除附件"
                onclick={() => removeFile(entry.key)}
              >
                <RiCloseLine />
              </Attachment.Action>
            </Attachment.Actions>
          </Attachment.Root>
        {/each}
      </Attachment.Group>
    {/if}

    <div class={["flex", "items-center", "gap-2", "px-6"]}>
      <input
        bind:this={fileInput}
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
      <Textarea
        class={["min-h-9"]}
        placeholder="发消息或创建任务，/ 调用指令，@ 文件或对话"
        bind:value={message}
        rows={1}
        onkeydown={handleKeydown}
      />
      <Button
        size="icon"
        aria-label="发送"
        title="发送"
        disabled={!canSend}
        onclick={send}
      >
        <RiSendPlane2Line />
      </Button>
    </div>
  </div>
</section>
