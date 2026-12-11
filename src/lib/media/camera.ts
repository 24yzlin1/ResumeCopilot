// TODO(owner E): implement the camera preview lifecycle.
export async function startCameraPreview(
  videoElement: HTMLVideoElement,
): Promise<MediaStream | undefined> {
  void videoElement;

  return undefined;
}

export function stopAllTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function stopCameraStream(stream: MediaStream): void {
  stopAllTracks(stream);
}
