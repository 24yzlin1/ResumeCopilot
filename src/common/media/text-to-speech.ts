// Text-to-speech playback through the browser speechSynthesis API.
// The caller controls when playback starts and stops; language follows the config.

export function speak(
  text: string,
  language = "zh-CN",
  onEnd?: () => void,
): void {
  if (text.trim().length === 0 || typeof speechSynthesis === "undefined") {
    onEnd?.();

    return;
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.rate = 1;

  if (onEnd !== undefined) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }

  speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof speechSynthesis === "undefined") {
    return;
  }

  speechSynthesis.cancel();
}
