import test from 'node:test';
import assert from 'node:assert/strict';
import type { VoiceDraftItem } from '../types';
import {
  isSpeechAutoLockSuppressed,
  releaseSpeechAutoLockSuppression,
  suppressAutoLockForSpeech,
} from './speechInput';
import {
  EMPTY_VOICE_DRAFT_EDITOR_STATE,
  VOICE_DRAFT_TTL_MS,
  applySpeechTranscriptToDraftState,
  clearVoiceDraft,
  finalizeLiveDrafts,
  formatDraftRemainingLabel,
  getPersistableVoiceDraftPayload,
  hasActiveVoiceDraft,
  hydrateVoiceDraftState,
  loadVoiceDraft,
  removeDraftAtIndex,
  saveVoiceDraft,
  updateDraftAtIndex,
  type StorageLike,
  type VoiceDraftEditorState,
} from './voiceDraftStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

const sampleDraft: VoiceDraftItem = {
  title: 'Свет',
  amount: 1250,
  currency: 'UAH',
  amountUAH: 1250,
  type: 'expense',
  category: 'Свет',
  date: '2026-12-14',
};

const sampleDraftGas: VoiceDraftItem = {
  title: 'Распределение газа',
  amount: 300,
  currency: 'UAH',
  amountUAH: 300,
  type: 'expense',
  category: 'Газ',
  date: '2026-12-14',
};

const sampleDraftWater: VoiceDraftItem = {
  title: 'Горячая вода',
  amount: 420,
  currency: 'UAH',
  amountUAH: 420,
  type: 'expense',
  category: 'Вода',
  date: '2026-12-14',
};

test('saveVoiceDraft & loadVoiceDraft restore unsaved entries within 1 hour', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  assert.equal(saveVoiceDraft('utilities', 'Свет 1250', [sampleDraft], t0, storage), true);
  assert.equal(hasActiveVoiceDraft('utilities', t0 + 10_000, storage), true);
  assert.equal(hasActiveVoiceDraft('budget', t0 + 10_000, storage), false);

  const loaded = loadVoiceDraft('utilities', t0 + 15 * 60_000, storage);
  assert.ok(loaded);
  assert.equal(loaded.transcript, 'Свет 1250');
  assert.equal(loaded.drafts.length, 1);
  assert.equal(loaded.drafts[0].amount, 1250);
  assert.equal(loaded.remainingMs, 45 * 60_000);
});

test('loadVoiceDraft automatically expires and clears drafts older than 1 hour', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  saveVoiceDraft('budget', 'Кофе 150', [sampleDraft], t0, storage);
  assert.ok(loadVoiceDraft('budget', t0 + VOICE_DRAFT_TTL_MS, storage));
  assert.equal(loadVoiceDraft('budget', t0 + VOICE_DRAFT_TTL_MS + 1, storage), null);
  assert.equal(hasActiveVoiceDraft('budget', t0 + VOICE_DRAFT_TTL_MS + 1, storage), false);
});

test('saveVoiceDraft with empty content clears any existing draft', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  saveVoiceDraft('utilities', 'Вода 420', [sampleDraft], t0, storage);
  assert.equal(hasActiveVoiceDraft('utilities', t0 + 1000, storage), true);

  assert.equal(saveVoiceDraft('utilities', '   ', [], t0 + 2000, storage), false);
  assert.equal(loadVoiceDraft('utilities', t0 + 2000, storage), null);
});

test('clearVoiceDraft removes only the targeted mode', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  saveVoiceDraft('budget', 'Кофе 90', [sampleDraft], t0, storage);
  saveVoiceDraft('utilities', 'Газ 800', [sampleDraft], t0, storage);

  clearVoiceDraft('utilities', storage);
  assert.equal(hasActiveVoiceDraft('utilities', t0 + 1000, storage), false);
  assert.equal(hasActiveVoiceDraft('budget', t0 + 1000, storage), true);
});

test('formatDraftRemainingLabel localizes remaining minutes', () => {
  assert.equal(formatDraftRemainingLabel(59 * 60_000, 'ru'), '59 мин');
  assert.equal(formatDraftRemainingLabel(59 * 60_000, 'uk'), '59 хв');
  assert.equal(formatDraftRemainingLabel(59 * 60_000, 'en'), '59 min');
  assert.equal(formatDraftRemainingLabel(5_000, 'ru'), '1 мин');
});

test('deleting a live or committed draft removes it permanently and clears mic input box', () => {
  // User typed two entries into the live box
  let state: VoiceDraftEditorState = {
    committedDrafts: [],
    liveDrafts: [sampleDraftGas, sampleDraftWater],
    transcript: 'распределение газа 300, горячая вода 420',
  };

  // Delete index 0 ("Распределение газа")
  state = removeDraftAtIndex(state, 0);
  assert.equal(state.transcript, '', 'raw mic input box must clear immediately');
  assert.equal(state.liveDrafts.length, 0);
  assert.equal(state.committedDrafts.length, 1);
  assert.equal(state.committedDrafts[0].title, 'Горячая вода');

  // Next speech dictation must append cleanly without resurrecting the deleted item
  state = applySpeechTranscriptToDraftState(state, 'свет 1250', true, () => [sampleDraft]);
  assert.equal(state.transcript, '', 'mic input box must clear after final dictation');
  assert.equal(state.liveDrafts.length, 0);
  assert.deepEqual(
    state.committedDrafts.map((d) => d.title),
    ['Горячая вода', 'Свет']
  );

  // Deleting all remaining items leaves an empty persistable payload
  state = removeDraftAtIndex(state, 0);
  state = removeDraftAtIndex(state, 0);
  const persisted = getPersistableVoiceDraftPayload(state);
  assert.equal(persisted.transcript, '');
  assert.equal(persisted.drafts.length, 0);
});

test('hydrating a saved draft restores surviving cards with an empty mic input field', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;
  saveVoiceDraft('utilities', 'старый текст газ 300', [sampleDraftWater], t0, storage);

  const loaded = loadVoiceDraft('utilities', t0 + 60_000, storage);
  const hydrated = hydrateVoiceDraftState(loaded);

  assert.equal(hydrated.transcript, '', 'restored draft must keep mic input field clean');
  assert.equal(hydrated.liveDrafts.length, 0);
  assert.equal(hydrated.committedDrafts.length, 1);
  assert.equal(hydrated.committedDrafts[0].title, 'Горячая вода');
});

test('editing a live draft promotes cards to committed and clears transcript so future speech preserves edits', () => {
  let state: VoiceDraftEditorState = {
    committedDrafts: [],
    liveDrafts: [sampleDraftGas, sampleDraftWater],
    transcript: 'распределение газа 300, горячая вода 420',
  };

  state = updateDraftAtIndex(state, 0, (item) => ({ ...item, amount: 350, amountUAH: 350 }));
  assert.equal(state.transcript, '');
  assert.equal(state.liveDrafts.length, 0);
  assert.equal(state.committedDrafts[0].amount, 350);

  // Interim speech previews in liveDrafts without touching committed edits
  state = applySpeechTranscriptToDraftState(state, 'свет 1250', false, () => [sampleDraft]);
  assert.equal(state.transcript, 'свет 1250');
  assert.equal(state.liveDrafts.length, 1);
  assert.equal(state.committedDrafts[0].amount, 350);

  // Finalizing recording commits live cards and clears transcript
  state = finalizeLiveDrafts(state);
  assert.equal(state.transcript, '');
  assert.equal(state.liveDrafts.length, 0);
  assert.equal(state.committedDrafts.length, 3);
  assert.equal(state.committedDrafts[0].amount, 350);
  assert.equal(EMPTY_VOICE_DRAFT_EDITOR_STATE.transcript, '');
});

test('speech auto-lock suppression protects active mic permission flow and releases after grace window', () => {
  const now = Date.now();
  suppressAutoLockForSpeech(60_000);
  assert.equal(isSpeechAutoLockSuppressed(now + 10_000), true);

  releaseSpeechAutoLockSuppression(500);
  assert.equal(isSpeechAutoLockSuppressed(Date.now() + 100), true);
  assert.equal(isSpeechAutoLockSuppressed(Date.now() + 2_000), false);
});

