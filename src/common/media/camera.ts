// Camera preview lifecycle: local preview only, no capture, no upload.

export async function startCameraPreview(
  videoElement: HTMLVideoElement,
): Promise<MediaStream | undefined> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return undefined;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false,
    });

    videoElement.srcObject = stream;
    await videoElement.play();

    return stream;
  } catch {
    // Permission denied or no device: caller falls back to text input.
    return undefined;
  }
}

export function stopAllTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function stopCameraStream(stream: MediaStream): void {
  stopAllTracks(stream);
}
