<script lang="ts">
  import { onMount } from "svelte";
  import { RiVideoOnLine } from "remixicon-svelte";

  import { startCameraPreview, stopCameraStream } from "@/common/media/camera";
  import * as AspectRatio from "$lib/components/ui/aspect-ratio";

  let videoElement = $state<HTMLVideoElement | null>(null);
  let stream = $state<MediaStream | undefined>(undefined);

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

<AspectRatio.Root
  ratio={16 / 9}
  class={["relative", "overflow-hidden", "rounded-2xl", "bg-muted"]}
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
      <RiVideoOnLine class={["size-5"]} />
    </div>
  {/if}
  <video
    bind:this={videoElement}
    class={["size-full", "object-cover", stream === undefined ? "hidden" : ""]}
    autoplay
    muted
    playsinline
  ></video>
</AspectRatio.Root>

<!-- TODO(owner E): implement the camera preview lifecycle in src/lib/media/camera.ts. -->
