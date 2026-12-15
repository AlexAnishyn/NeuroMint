import { pickLang } from '../data/constants';
import type { LangCode, VoiceDraftItem } from '../types';

export type VoiceDraftMode = 'budget' | 'utilities';

export const VOICE_DRAFT_TTL_MS = 60 * 60 * 1000; // 1 hour

const STORAGE_KEYS: Record<VoiceDraftMode, string> = {
  budget: 'my_budget_voice_draft_budget_v1',
  utilities: 'my_budget_voice_draft_utilities_v1',
};

export interface PersistedVoiceDraft {
  mode: VoiceDraftMode;
  transcript: string;
  drafts: VoiceDraftItem[];
  savedAt: number;
}

export interface LoadedVoiceDraft extends PersistedVoiceDraft {
  remainingMs: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ignore
  }
  return null;
}

export function getVoiceDraftStorageKey(mode: VoiceDraftMode): string {
  return STORAGE_KEYS[mode];
}

export function clearVoiceDraft(
  mode: VoiceDraftMode,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(getVoiceDraftStorageKey(mode));
  } catch {
    // ignore
  }
}

export function saveVoiceDraft(
  mode: VoiceDraftMode,
  transcript: string,
  drafts: VoiceDraftItem[],
  now: number = Date.now(),
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  const cleanTranscript = String(transcript || '');
  const hasContent = cleanTranscript.trim().length > 0 || drafts.length > 0;
  if (!hasContent) {
    clearVoiceDraft(mode, storage);
    return false;
  }
  const payload: PersistedVoiceDraft = {
    mode,
    transcript: cleanTranscript,
    drafts,
    savedAt: now,
  };
  try {
    storage.setItem(getVoiceDraftStorageKey(mode), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadVoiceDraft(
  mode: VoiceDraftMode,
  now: number = Date.now(),
  storage: StorageLike | null = getDefaultStorage()
): LoadedVoiceDraft | null {
  if (!storage) return null;
  const key = getVoiceDraftStorageKey(mode);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedVoiceDraft> | null;
    if (!parsed || typeof parsed !== 'object') {
      storage.removeItem(key);
      return null;
    }
    const savedAt = Number(parsed.savedAt);
    if (!Number.isFinite(savedAt) || savedAt <= 0) {
      storage.removeItem(key);
      return null;
    }
    const elapsed = now - savedAt;
    if (elapsed < 0 || elapsed > VOICE_DRAFT_TTL_MS) {
      storage.removeItem(key);
      return null;
    }
    const transcript = typeof parsed.transcript === 'string' ? parsed.transcript : '';
    const drafts = Array.isArray(parsed.drafts)
      ? (parsed.drafts as VoiceDraftItem[]).filter(
          (item) => item && typeof item === 'object' && typeof item.title === 'string'
        )
      : [];
    if (!transcript.trim() && drafts.length === 0) {
      storage.removeItem(key);
      return null;
    }
    return {
      mode,
      transcript,
      drafts,
      savedAt,
      remainingMs: Math.max(0, VOICE_DRAFT_TTL_MS - elapsed),
    };
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
    return null;
  }
}

export function hasActiveVoiceDraft(
  mode: VoiceDraftMode,
  now: number = Date.now(),
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  return loadVoiceDraft(mode, now, storage) !== null;
}

export function formatDraftRemainingLabel(remainingMs: number, lang: LangCode): string {
  const mins = Math.max(1, Math.ceil(remainingMs / 60000));
  return pickLang(lang, `${mins} min`, `${mins} мин`, `${mins} хв`);
}

export interface VoiceDraftEditorState {
  committedDrafts: VoiceDraftItem[];
  liveDrafts: VoiceDraftItem[];
  transcript: string;
}

export const EMPTY_VOICE_DRAFT_EDITOR_STATE: VoiceDraftEditorState = {
  committedDrafts: [],
  liveDrafts: [],
  transcript: '',
};

/**
 * Hydrates VoiceModal editor state from a restored 1-hour draft.
 * Whenever cards exist, keeps the microphone input field completely clean (`""`)
 * so reopening lets the user delete old cards or dictate fresh ones cleanly.
 */
export function hydrateVoiceDraftState(
  loaded: LoadedVoiceDraft | null,
  parseFallback?: (transcript: string) => VoiceDraftItem[]
): VoiceDraftEditorState {
  if (!loaded) return { ...EMPTY_VOICE_DRAFT_EDITOR_STATE };
  if (loaded.drafts.length > 0) {
    return {
      committedDrafts: loaded.drafts.map((item) => ({ ...item })),
      liveDrafts: [],
      transcript: '',
    };
  }
  const cleanTranscript = loaded.transcript.trim();
  if (!cleanTranscript) return { ...EMPTY_VOICE_DRAFT_EDITOR_STATE };
  if (parseFallback) {
    const parsed = parseFallback(cleanTranscript);
    if (parsed.length > 0) {
      return {
        committedDrafts: parsed,
        liveDrafts: [],
        transcript: '',
      };
    }
  }
  return {
    committedDrafts: [],
    liveDrafts: [],
    transcript: loaded.transcript,
  };
}

/**
 * Promotes any live preview cards into committed cards and clears the mic input field.
 * If the input has unparsed text (zero live cards), leaves it intact only when keepUnparsedText is true.
 */
export function finalizeLiveDrafts(
  state: VoiceDraftEditorState,
  keepUnparsedText = true
): VoiceDraftEditorState {
  if (state.liveDrafts.length > 0) {
    return {
      committedDrafts: [...state.committedDrafts, ...state.liveDrafts],
      liveDrafts: [],
      transcript: '',
    };
  }
  if (!keepUnparsedText && state.transcript) {
    return {
      ...state,
      transcript: '',
    };
  }
  return state;
}

/**
 * Applies a speech recognition result without ever re-parsing or resurrecting
 * previously deleted entries. When finalized with >= 1 parsed card, commits
 * those cards and clears the microphone input box completely.
 */
export function applySpeechTranscriptToDraftState(
  state: VoiceDraftEditorState,
  spoken: string,
  isFinal: boolean,
  parse: (text: string) => VoiceDraftItem[]
): VoiceDraftEditorState {
  const piece = spoken.trim();
  if (!piece) return state;
  const parsed = parse(piece);
  if (isFinal) {
    if (parsed.length > 0) {
      return {
        committedDrafts: [...state.committedDrafts, ...parsed],
        liveDrafts: [],
        transcript: '',
      };
    }
    return {
      committedDrafts: state.committedDrafts,
      liveDrafts: [],
      transcript: piece,
    };
  }
  return {
    committedDrafts: state.committedDrafts,
    liveDrafts: parsed,
    transcript: piece,
  };
}

/**
 * Permanently removes a card by its unified index (`[...committedDrafts, ...liveDrafts]`).
 * If the removed card came from live input, promotes the remaining live cards to
 * committed and clears the raw transcript so the deleted card can never reappear.
 */
export function removeDraftAtIndex(
  state: VoiceDraftEditorState,
  idx: number
): VoiceDraftEditorState {
  const committedCount = state.committedDrafts.length;
  if (idx < 0 || idx >= committedCount + state.liveDrafts.length) {
    return state;
  }
  if (idx < committedCount) {
    return {
      ...state,
      committedDrafts: state.committedDrafts.filter((_, i) => i !== idx),
    };
  }
  const liveIdx = idx - committedCount;
  const survivingLive = state.liveDrafts.filter((_, i) => i !== liveIdx);
  return {
    committedDrafts: [...state.committedDrafts, ...survivingLive],
    liveDrafts: [],
    transcript: '',
  };
}

/**
 * Updates a card by its unified index. If the edited card was live, promotes all
 * live cards (with the edit applied) to committed and clears the raw transcript
 * so subsequent voice input never overwrites manual edits.
 */
export function updateDraftAtIndex(
  state: VoiceDraftEditorState,
  idx: number,
  updater: (item: VoiceDraftItem) => VoiceDraftItem
): VoiceDraftEditorState {
  const committedCount = state.committedDrafts.length;
  if (idx < 0 || idx >= committedCount + state.liveDrafts.length) {
    return state;
  }
  if (idx < committedCount) {
    return {
      ...state,
      committedDrafts: state.committedDrafts.map((item, i) => (i === idx ? updater(item) : item)),
    };
  }
  const liveIdx = idx - committedCount;
  const promotedLive = state.liveDrafts.map((item, i) => (i === liveIdx ? updater(item) : item));
  return {
    committedDrafts: [...state.committedDrafts, ...promotedLive],
    liveDrafts: [],
    transcript: '',
  };
}

/**
 * Returns the clean storage payload for 1-hour persistence.
 * Stores surviving cards with an empty transcript whenever cards exist,
 * ensuring reopening always shows a clean microphone input box.
 */
export function getPersistableVoiceDraftPayload(state: VoiceDraftEditorState): {
  transcript: string;
  drafts: VoiceDraftItem[];
} {
  const drafts = [...state.committedDrafts, ...state.liveDrafts];
  if (drafts.length > 0) {
    return { transcript: '', drafts };
  }
  return { transcript: state.transcript.trim(), drafts: [] };
}

