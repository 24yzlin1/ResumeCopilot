<script lang="ts">
  import { onMount } from "svelte";
  import { RiVideoOnLine } from "remixicon-svelte";

  import { startCameraPreview, stopCameraStream } from "@/common/media/camera";

  let {
    compact = false,
  }: {
    compact?: boolean;
  } = $props();

  let videoElement = $state<HTMLVideoElement | null>(null);
  let stream = $state<MediaStream | undefined>(undefined);

  let offsetX = $state(0);
  let offsetY = $state(0);
  let dragging = $state(false);
  let startPointerX = 0;
  let startPointerY = 0;
  let startOffsetX = 0;
  let startOffsetY = 0;

  function clampOffset(x: number, y: number): { x: number; y: number } {
    const width = 192;
    const height = 108;
    const gutter = 8;
    // Compact layout is anchored at right-6 bottom-36 (24px / 144px from edges).
    const baseLeft = window.innerWidth - 24 - width;
    const baseTop = window.innerHeight - 144 - height;
    const minX = gutter - baseLeft;
    const maxX = window.innerWidth - gutter - width - baseLeft;
    const minY = gutter - baseTop;
    const maxY = window.innerHeight - gutter - height - baseTop;

    return {
      x: Math.min(maxX, Math.max(minX, x)),
      y: Math.min(maxY, Math.max(minY, y)),
    };
  }

  function handlePointerDown(event: PointerEvent): void {
    if (!compact) {
      return;
    }

    dragging = true;
    startPointerX = event.clientX;
    startPointerY = event.clientY;
    startOffsetX = offsetX;
    startOffsetY = offsetY;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent): void {
    if (!dragging) {
      return;
    }

    const next = clampOffset(
      startOffsetX + event.clientX - startPointerX,
      startOffsetY + event.clientY - startPointerY,
    );
    offsetX = next.x;
    offsetY = next.y;
  }

  function handlePointerUp(event: PointerEvent): void {
    if (!dragging) {
      return;
    }

    dragging = false;
    const target = event.currentTarget as HTMLElement;

    if (target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
  }

  onMount(() => {
    const element = videoElement;

    if (element === null) {
      return;
    }

    let active = true;

    void startCameraPreview(element).then((nextStream) => {
      if (!active) {
        if (nextStream !== undefined) {
          stopCameraStream(nextStream);
        }

        return;
      }

      stream = nextStream;
    });

    return () => {
      active = false;

      if (stream !== undefined) {
        stopCameraStream(stream);
        stream = undefined;
      }
    };
  });
</script>

<!-- Keep a single video element across both layouts so the camera stream is never restarted. -->
<div
  class={compact
    ? [
        "fixed",
        "bottom-36",
        "right-6",
        "z-40",
        "w-48",
        "aspect-video",
        "overflow-hidden",
        "rounded-xl",
        "bg-muted",
        "shadow-xl",
        "ring-1",
        "ring-foreground/10",
        "touch-none",
        dragging ? "cursor-grabbing" : "cursor-grab",
      ]
    : ["absolute", "inset-0", "overflow-hidden", "rounded-2xl", "bg-muted"]}
  style={compact
    ? `transform: translate(${offsetX}px, ${offsetY}px)`
    : undefined}
  role="presentation"
  onpointerdown={handlePointerDown}
  onpointermove={handlePointerMove}
  onpointerup={handlePointerUp}
  onpointercancel={handlePointerUp}
>
  {#if stream === undefined}
    <div
      class={[
        "flex",
        "size-full",
        "items-center",
        "justify-center",
        "text-muted-foreground",
      ]}
    >
      <RiVideoOnLine class={compact ? "size-4" : "size-5"} />
    </div>
  {/if}
  <video
    bind:this={videoElement}
    class={["size-full", "object-cover", stream === undefined ? "hidden" : ""]}
    autoplay
    muted
    playsinline
  ></video>
</div>
