export interface SpeechTranscript {
  transcript: string;
  isFinal: boolean;
}

export interface SpeechRecognizerOptions {
  language?: string;
  onTranscript: (result: SpeechTranscript) => void;
  onError?: (message: string) => void;
}

export interface SpeechRecognizer {
  start(): void;
  stop(): void;
}

// TODO(owner E): wrap the browser SpeechRecognition API, including the webkit prefix.
export function createSpeechRecognizer(
  options: SpeechRecognizerOptions,
): SpeechRecognizer {
  void options;

  return {
    start(): void {
      // TODO(owner E): start recognition with the configured language.
    },
    stop(): void {
      // TODO(owner E): stop recognition and flush the final transcript.
    },
  };
}
