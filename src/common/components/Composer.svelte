<script lang="ts">
  import {
    RiAddLine,
    RiCloseLine,
    RiCodeLine,
    RiFileExcel2Line,
    RiFileLine,
    RiFilePdf2Line,
    RiFilePpt2Line,
    RiFileTextLine,
    RiFileWordLine,
    RiFileZipLine,
    RiImageLine,
    RiSendPlane2Line,
  } from "remixicon-svelte";

  import * as Attachment from "$lib/components/ui/attachment";
  import { Button } from "$lib/components/ui/button";
  import { Textarea } from "$lib/components/ui/textarea";

  type FileIcon = typeof RiFileLine;

  const { onSend }: { onSend: (message: string) => void } = $props();

  let message = $state("");
  let files = $state<File[]>([]);
  let fileInput = $state<HTMLInputElement | null>(null);

  const canSend = $derived(message.trim().length > 0 || files.length > 0);

  function resolveFileIcon(file: File): FileIcon {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

    switch (extension) {
      case "pdf":
        return RiFilePdf2Line;
      case "doc":
      case "docx":
        return RiFileWordLine;
      case "xls":
      case "xlsx":
      case "csv":
        return RiFileExcel2Line;
      case "ppt":
      case "pptx":
        return RiFilePpt2Line;
      case "png":
      case "jpg":
      case "jpeg":
      case "gif":
      case "webp":
      case "svg":
        return RiImageLine;
      case "zip":
      case "rar":
      case "7z":
        return RiFileZipLine;
      case "md":
      case "txt":
        return RiFileTextLine;
      case "ts":
      case "js":
      case "json":
      case "svelte":
      case "css":
      case "html":
      case "py":
      case "go":
        return RiCodeLine;
      default:
        return RiFileLine;
    }
  }

  function addFiles(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;

    if (input.files !== null) {
      files = [...files, ...Array.from(input.files)];
    }

    input.value = "";
  }

  function removeFile(index: number): void {
    files = files.filter((_, position) => position !== index);
  }

  function send(): void {
    if (!canSend) {
      return;
    }

    onSend(message.trim());
    message = "";
    files = [];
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
    {#if files.length > 0}
      <Attachment.Group class={["px-6"]}>
        {#each files as file, index (file.name + String(index))}
          {@const Icon = resolveFileIcon(file)}
          <Attachment.Root class={["max-w-52"]}>
            <Attachment.Media>
              <Icon />
            </Attachment.Media>
            <Attachment.Content>
              <Attachment.Title>{file.name}</Attachment.Title>
            </Attachment.Content>
            <Attachment.Actions>
              <Attachment.Action
                aria-label="移除附件"
                onclick={() => removeFile(index)}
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
