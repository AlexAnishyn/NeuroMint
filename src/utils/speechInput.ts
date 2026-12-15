import { pickLang } from '../data/constants';
import type { LangCode } from '../types';

export interface SpeechResultPayload {
  ok: boolean;
  text?: string;
  error?: string;
}

interface SpeechRecognitionAltLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAltLike;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface NativeSpeechBridgeWindow {
  NeuroMintSpeech?: {
    postMessage: (msg: string) => void;
  };
  __nmSpeechResolve?: (reqId: string, payload: SpeechResultPayload) => void;
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export interface SpeechSessionHandle {
  stop: () => void;
}

export interface StartSpeechOptions {
  lang: LangCode;
  continuous?: boolean;
  prompt?: string;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

const pendingNativeRequests = new Map<string, (payload: SpeechResultPayload) => void>();

let speechAutoLockSuppressedUntil = 0;

/**
 * Temporarily suppresses App.tsx `autoLockOnHide` while a microphone permission
 * dialog or native speech recognizer overlay is active, so granting mic permission
 * never kicks the user back to the lock screen or feels like an app restart.
 */
export function suppressAutoLockForSpeech(durationMs = 90_000): void {
  const target = Date.now() + Math.max(0, durationMs);
  if (target > speechAutoLockSuppressedUntil) {
    speechAutoLockSuppressedUntil = target;
  }
}

export function releaseSpeechAutoLockSuppression(graceMs = 3_000): void {
  speechAutoLockSuppressedUntil = Date.now() + Math.max(0, graceMs);
}

export function isSpeechAutoLockSuppressed(now: number = Date.now()): boolean {
  return now < speechAutoLockSuppressedUntil;
}

function ensureNativeSpeechCallback(): void {
  const w = window as unknown as NativeSpeechBridgeWindow;
  if (!w.__nmSpeechResolve) {
    w.__nmSpeechResolve = (reqId: string, payload: SpeechResultPayload) => {
      const resolver = pendingNativeRequests.get(reqId);
      if (resolver) {
        pendingNativeRequests.delete(reqId);
        resolver(payload || { ok: false, error: 'unknown' });
      }
    };
  }
}

export function getSpeechLocale(lang: LangCode): string {
  if (lang === 'uk') return 'uk-UA';
  if (lang === 'en') return 'en-US';
  return 'ru-RU';
}

export function hasNativeAndroidSpeechBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as NativeSpeechBridgeWindow;
  return Boolean(w.NeuroMintSpeech && typeof w.NeuroMintSpeech.postMessage === 'function');
}

export function hasWebSpeechRecognition(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as NativeSpeechBridgeWindow;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function formatSpeechErrorMessage(errorCode: string | undefined, lang: LangCode): string {
  const code = String(errorCode || '').toLowerCase();
  if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'permission-denied') {
    return pickLang(
      lang,
      'Microphone permission denied. Allow microphone access in settings.',
      'Нет доступа к микрофону. Разрешите микрофон в настройках.',
      'Немає доступу до мікрофона. Дозвольте мікрофон у налаштуваннях.'
    );
  }
  if (code === 'audio-capture') {
    return pickLang(
      lang,
      'Microphone not found or busy.',
      'Микрофон не найден или занят другим приложением.',
      'Мікрофон не знайдено або він зайнятий іншим додатком.'
    );
  }
  if (code === 'no-speech') {
    return pickLang(
      lang,
      'No speech detected. Try speaking closer to the microphone.',
      'Речь не распознана. Попробуйте сказать ещё раз.',
      'Мовлення не розпізнано. Спробуйте сказати ще раз.'
    );
  }
  if (code === 'network') {
    return pickLang(
      lang,
      'Speech recognition needs an internet connection.',
      'Для распознавания речи нужен доступ к интернету.',
      'Для розпізнавання мовлення потрібен доступ до інтернету.'
    );
  }
  if (code === 'cancelled') {
    return '';
  }
  return pickLang(
    lang,
    'Voice input is unavailable here. You can type or use the keyboard mic below.',
    'Голосовой ввод недоступен здесь. Вы можете ввести текст или использовать микрофон на клавиатуре.',
    'Голосовий ввід недоступний тут. Ви можете ввести текст або скористатися мікрофоном на клавіатурі.'
  );
}

function isAndroidBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
}

/**
 * Starts speech recognition using:
 * 1) Native Android in-process SpeechRecognizer bridge when running inside the NeuroMint APK,
 * 2) Web Speech API (with safe Android Chrome deduplication and real error messages) otherwise.
 */
export function startSpeechRecognition(opts: StartSpeechOptions): SpeechSessionHandle | null {
  if (typeof window === 'undefined') {
    opts.onError(formatSpeechErrorMessage('unavailable', opts.lang));
    opts.onEnd();
    return null;
  }

  suppressAutoLockForSpeech(90_000);
  const locale = getSpeechLocale(opts.lang);
  const w = window as unknown as NativeSpeechBridgeWindow;

  // 1. Native Android APK bridge (reliable inside Android WebView where Web Speech API is missing)
  if (hasNativeAndroidSpeechBridge()) {
    ensureNativeSpeechCallback();
    const reqId = `sp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let settled = false;

    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      pendingNativeRequests.delete(reqId);
      releaseSpeechAutoLockSuppression(2_500);
      opts.onEnd();
    }, 65_000);

    pendingNativeRequests.set(reqId, (payload) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      releaseSpeechAutoLockSuppression(3_000);
      const text = (payload.text || '').trim();
      if (payload.ok && text) {
        opts.onResult(text, true);
        opts.onEnd();
        return;
      }
      // If native recognizer reports unavailable, try Web Speech API fallback once
      if (payload.error === 'unavailable' && hasWebSpeechRecognition()) {
        startWebSpeechFallback(opts, locale);
        return;
      }
      const msg = formatSpeechErrorMessage(payload.error, opts.lang);
      if (msg) opts.onError(msg);
      opts.onEnd();
    });

    try {
      w.NeuroMintSpeech!.postMessage(
        JSON.stringify({
          action: 'start',
          reqId,
          lang: locale,
          prompt:
            opts.prompt ||
            pickLang(opts.lang, 'Speak now...', 'Говорите...', 'Говоріть...'),
        })
      );
      return {
        stop: () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          pendingNativeRequests.delete(reqId);
          releaseSpeechAutoLockSuppression(2_500);
          try {
            w.NeuroMintSpeech?.postMessage(JSON.stringify({ action: 'stop', reqId }));
          } catch {
            // ignore
          }
          opts.onEnd();
        },
      };
    } catch {
      settled = true;
      window.clearTimeout(timeoutId);
      pendingNativeRequests.delete(reqId);
      // Fall through to Web Speech API
    }
  }

  return startWebSpeechFallback(opts, locale);
}

function startWebSpeechFallback(
  opts: StartSpeechOptions,
  locale: string
): SpeechSessionHandle | null {
  const w = window as unknown as NativeSpeechBridgeWindow;
  const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!SR) {
    opts.onError(formatSpeechErrorMessage('unavailable', opts.lang));
    opts.onEnd();
    return null;
  }

  try {
    const rec = new SR();
    rec.lang = locale;
    // On Android Chrome, continuous=true causes duplicate/replayed interim results; single-shot is far cleaner.
    rec.continuous = Boolean(opts.continuous) && !isAndroidBrowser();
    rec.interimResults = true;

    let ended = false;
    let finalSegments: string[] = [];

    rec.onresult = (ev) => {
      let interim = '';
      const startIdx = typeof ev.resultIndex === 'number' ? ev.resultIndex : 0;
      if (startIdx === 0) {
        finalSegments = [];
      }
      for (let i = startIdx; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        const piece = (res?.[0]?.transcript || '').trim();
        if (!piece) continue;
        if (res.isFinal) {
          finalSegments.push(piece);
        } else {
          interim = interim ? `${interim} ${piece}` : piece;
        }
      }
      const combined = [...finalSegments, interim].filter(Boolean).join(' ').trim();
      if (combined) {
        opts.onResult(combined, interim.length === 0);
      }
    };

    rec.onerror = (ev) => {
      if (ended) return;
      ended = true;
      releaseSpeechAutoLockSuppression(2_500);
      const errCode = ev?.error;
      if (errCode && errCode !== 'aborted') {
        const msg = formatSpeechErrorMessage(errCode, opts.lang);
        if (msg) opts.onError(msg);
      }
      opts.onEnd();
    };

    rec.onend = () => {
      if (ended) return;
      ended = true;
      releaseSpeechAutoLockSuppression(2_500);
      opts.onEnd();
    };

    rec.start();
    return {
      stop: () => {
        if (ended) return;
        ended = true;
        releaseSpeechAutoLockSuppression(2_500);
        try {
          rec.stop();
        } catch {
          try {
            rec.abort?.();
          } catch {
            // ignore
          }
        }
        opts.onEnd();
      },
    };
  } catch {
    releaseSpeechAutoLockSuppression(2_500);
    opts.onError(formatSpeechErrorMessage('unavailable', opts.lang));
    opts.onEnd();
    return null;
  }
}
