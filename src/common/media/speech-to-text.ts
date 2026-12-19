// Thin wrapper over the browser SpeechRecognition API, including the webkit prefix.
// Only final transcripts are emitted, one delta at a time, so the composer can append them.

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

interface RecognitionAlternative {
  readonly transcript: string;
}

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: RecognitionAlternative | undefined;
}

interface RecognitionResultList {
  readonly length: number;
  readonly [index: number]: RecognitionResult | undefined;
}

interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: RecognitionResultList;
}

interface RecognitionErrorEvent {
  readonly error: string;
}

interface RecognitionSession {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type RecognitionConstructor = new () => RecognitionSession;

interface RecognitionWindow extends Window {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
}

function resolveConstructor(): RecognitionConstructor | undefined {
  const recognitionWindow = window as RecognitionWindow;

  return (
    recognitionWindow.SpeechRecognition ??
    recognitionWindow.webkitSpeechRecognition
  );
}

function describeError(code: string): string {
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "麦克风权限被拒绝，请在浏览器地址栏的站点设置中允许麦克风后刷新重试。";
  }

  if (code === "no-speech") {
    return "未检测到语音，请靠近麦克风再试。";
  }

  if (code === "network") {
    return "语音识别网络连接失败，请检查网络后重试。";
  }

  return `语音识别出错：${code}`;
}

export function createSpeechRecognizer(
  options: SpeechRecognizerOptions,
): SpeechRecognizer {
  const recognizerConstructor = resolveConstructor();

  if (recognizerConstructor === undefined) {
    return {
      start(): void {
        options.onError?.("当前浏览器不支持语音识别。");
      },
      stop(): void {},
    };
  }

  const Constructor = recognizerConstructor;
  let session: RecognitionSession | undefined;
  let emittedCount = 0;

  function createSession(): RecognitionSession {
    emittedCount = 0;

    const nextSession = new Constructor();
    nextSession.lang = options.language ?? "zh-CN";
    nextSession.continuous = true;
    nextSession.interimResults = false;
    nextSession.maxAlternatives = 1;

    nextSession.onresult = (event: RecognitionEvent): void => {
      for (let index = 0; index < event.results.length; index += 1) {
        if (index < emittedCount) {
          continue;
        }

        const result = event.results[index];

        if (result === undefined || !result.isFinal) {
          continue;
        }

        const alternative = result[0];

        if (alternative === undefined || alternative.transcript.length === 0) {
          continue;
        }

        emittedCount = index + 1;
        options.onTranscript({
          transcript: alternative.transcript,
          isFinal: true,
        });
      }
    };

    nextSession.onerror = (event: RecognitionErrorEvent): void => {
      // Permission denial may not fire onend; clear the session so a retry can start fresh.
      session = undefined;
      options.onError?.(describeError(event.error));
    };

    nextSession.onend = (): void => {
      session = undefined;
    };

    return nextSession;
  }

  return {
    start(): void {
      if (session !== undefined) {
        return;
      }

      try {
        session = createSession();
        session.start();
      } catch {
        session = undefined;
        options.onError?.("语音识别启动失败，请重试。");
      }
    },
    stop(): void {
      if (session === undefined) {
        return;
      }

      const activeSession = session;
      session = undefined;
      activeSession.onend = null;
      activeSession.stop();
    },
  };
}
