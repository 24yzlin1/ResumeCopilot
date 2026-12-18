<script lang="ts">
  import {
    RiCloseLine,
    RiDownloadLine,
    RiFileCodeLine,
    RiFileExcelLine,
    RiFileImageLine,
    RiFileLine,
    RiFileMusicLine,
    RiFilePdfLine,
    RiFilePptLine,
    RiFileTextLine,
    RiFileVideoLine,
    RiFileWordLine,
    RiFileZipLine,
  } from "remixicon-svelte";

  import { Button } from "$lib/components/ui/button";
  import * as Item from "$lib/components/ui/item";
  import { cn } from "$lib/utils";
  import { Spinner } from "@/lib/components/ui/spinner";

  type FileCardState = "loading" | "ready";

  const iconByExtension: Record<string, typeof RiFileLine> = {
    pdf: RiFilePdfLine,
    doc: RiFileWordLine,
    docx: RiFileWordLine,
    xls: RiFileExcelLine,
    xlsx: RiFileExcelLine,
    csv: RiFileExcelLine,
    ppt: RiFilePptLine,
    pptx: RiFilePptLine,
    md: RiFileTextLine,
    txt: RiFileTextLine,
    json: RiFileCodeLine,
    js: RiFileCodeLine,
    jsx: RiFileCodeLine,
    ts: RiFileCodeLine,
    tsx: RiFileCodeLine,
    html: RiFileCodeLine,
    css: RiFileCodeLine,
    py: RiFileCodeLine,
    java: RiFileCodeLine,
    go: RiFileCodeLine,
    rs: RiFileCodeLine,
    c: RiFileCodeLine,
    cpp: RiFileCodeLine,
    sh: RiFileCodeLine,
    zip: RiFileZipLine,
    rar: RiFileZipLine,
    "7z": RiFileZipLine,
    png: RiFileImageLine,
    jpg: RiFileImageLine,
    jpeg: RiFileImageLine,
    gif: RiFileImageLine,
    webp: RiFileImageLine,
    svg: RiFileImageLine,
    mp3: RiFileMusicLine,
    wav: RiFileMusicLine,
    mp4: RiFileVideoLine,
    mov: RiFileVideoLine,
    webm: RiFileVideoLine,
  };

  const {
    name,
    sizeBytes,
    state = "ready",
    href,
    onRemove,
    class: className,
  }: {
    name: string;
    sizeBytes?: number;
    state?: FileCardState;
    href?: string;
    onRemove?: () => void;
    class?: string;
  } = $props();

  function resolveFileIcon(fileName: string): typeof RiFileLine {
    const dotIndex = fileName.lastIndexOf(".");

    if (dotIndex < 0) {
      return RiFileLine;
    }

    const extension = fileName.slice(dotIndex + 1).toLowerCase();

    return iconByExtension[extension] ?? RiFileLine;
  }

  function formatFileSize(bytes: number | undefined): string {
    if (bytes === undefined) {
      return "";
    }

    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  const FileIcon = $derived(resolveFileIcon(name));
  const sizeLabel = $derived(formatFileSize(sizeBytes));
</script>

<Item.Root
  variant="muted"
  size="sm"
  aria-label={name}
  class={cn("max-w-64", "h-18", className)}
>
  <Item.Media variant="icon">
    {#if state === "loading"}
      <Spinner />
    {:else}
      <FileIcon />
    {/if}
  </Item.Media>

  <Item.Content>
    <Item.Title
      class={["line-clamp-1", ...(state !== "ready" ? ["shimmer"] : [])]}
    >
      {name}
    </Item.Title>
    {#if sizeLabel.length > 0}
      <Item.Description class={["font-mono"]}>{sizeLabel}</Item.Description>
    {/if}
  </Item.Content>

  {#if onRemove !== undefined || (state === "ready" && href !== undefined)}
    <Item.Actions>
      {#if state === "ready" && href !== undefined}
        <Button
          variant="ghost"
          size="icon-sm"
          {href}
          download={name}
          aria-label={`下载 ${name}`}
          title={`下载 ${name}`}
        >
          <RiDownloadLine />
        </Button>
      {/if}
      {#if onRemove !== undefined}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`移除 ${name}`}
          title="移除附件"
          onclick={onRemove}
        >
          <RiCloseLine />
        </Button>
      {/if}
    </Item.Actions>
  {/if}
</Item.Root>
