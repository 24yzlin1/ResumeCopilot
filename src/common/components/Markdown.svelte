<script lang="ts">
  import { marked } from "marked";

  const {
    markdown,
    streaming = false,
  }: { markdown?: string; streaming?: boolean } = $props();

  const html = $derived(
    marked.parse(markdown ?? "", { async: false }) as string,
  );
</script>

<article
  class={[
    "prose",
    "dark:prose-invert",
    "prose-neutral",
    "prose-sm",
    "max-w-none",
    "[&>*:first-child]:mt-0",
    "[&>*:last-child]:mb-0",
    streaming ? "streaming-fade" : "",
  ]}
>
  {@html html}
</article>

<style>
  .streaming-fade {
    -webkit-mask-image: linear-gradient(to bottom, #000 78%, transparent 100%);
    mask-image: linear-gradient(to bottom, #000 78%, transparent 100%);
  }
</style>
