import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DOUBLE_BACK_EXIT_WINDOW_MS,
  evaluateDoubleBackExit,
  popTabHistory,
  pushTabHistory,
  resolveBackAction,
} from './backNavigation';
import {
  DEFAULT_AUTOBACKUP_PATH,
  loadMonobankNotificationsEnabled,
  saveMonobankNotificationsEnabled,
} from './autoBackup';

test('tab history pushes unique transitions and pops back in LIFO order', () => {
  let hist = pushTabHistory([], 'operations', 'analytics');
  assert.deepEqual(hist, ['operations']);

  hist = pushTabHistory(hist, 'analytics', 'analytics');
  assert.deepEqual(hist, ['operations']);

  hist = pushTabHistory(hist, 'analytics', 'utilities');
  assert.deepEqual(hist, ['operations', 'analytics']);

  const p1 = popTabHistory(hist);
  assert.equal(p1.prevTab, 'analytics');
  assert.deepEqual(p1.nextHistory, ['operations']);

  const p2 = popTabHistory(p1.nextHistory);
  assert.equal(p2.prevTab, 'operations');
  assert.deepEqual(p2.nextHistory, []);

  const p3 = popTabHistory(p2.nextHistory);
  assert.equal(p3.prevTab, null);
});

test('resolveBackAction respects strict priority order (modals > selection > drill > search > tab > root)', () => {
  const base = {
    hasPendingDelete: false,
    hasDatePicker: false,
    hasFullscreenChart: false,
    hasFullscreenPicture: false,
    hasOpenModal: false,
    hasActiveSelection: false,
    hasAnalyticsDrill: false,
    hasActiveSearch: false,
    tabHistoryLength: 0,
  };

  assert.equal(resolveBackAction({ ...base, hasPendingDelete: true, hasOpenModal: true }), 'close_confirm_delete');
  assert.equal(resolveBackAction({ ...base, hasDatePicker: true, hasOpenModal: true }), 'close_date_picker');
  assert.equal(resolveBackAction({ ...base, hasFullscreenChart: true, hasAnalyticsDrill: true }), 'close_fullscreen_chart');
  assert.equal(resolveBackAction({ ...base, hasFullscreenPicture: true, tabHistoryLength: 2 }), 'close_fullscreen_picture');
  assert.equal(resolveBackAction({ ...base, hasFullscreenChart: true, hasFullscreenPicture: true }), 'close_fullscreen_chart');
  assert.equal(resolveBackAction({ ...base, hasOpenModal: true, hasActiveSelection: true }), 'close_modal');
  assert.equal(resolveBackAction({ ...base, hasActiveSelection: true, hasActiveSearch: true }), 'cancel_selection');
  assert.equal(resolveBackAction({ ...base, hasAnalyticsDrill: true, tabHistoryLength: 2 }), 'exit_analytics_drill');
  assert.equal(resolveBackAction({ ...base, hasActiveSearch: true, tabHistoryLength: 2 }), 'clear_search');
  assert.equal(resolveBackAction({ ...base, tabHistoryLength: 1 }), 'pop_tab');
  assert.equal(resolveBackAction(base), 'root_exit_check');
});

test('evaluateDoubleBackExit requires two taps within 2000ms window to minimize', () => {
  const first = evaluateDoubleBackExit(null, 10000);
  assert.equal(first.shouldExit, false);
  assert.equal(first.nextLastPressMs, 10000);

  const tooLate = evaluateDoubleBackExit(first.nextLastPressMs, 10000 + DOUBLE_BACK_EXIT_WINDOW_MS + 1);
  assert.equal(tooLate.shouldExit, false);
  assert.equal(tooLate.nextLastPressMs, 12001);

  const quickSecond = evaluateDoubleBackExit(tooLate.nextLastPressMs, 12001 + 850);
  assert.equal(quickSecond.shouldExit, true);
  assert.equal(quickSecond.nextLastPressMs, null);
});

test('autoBackup default path targets internal storage root Neuromint folder and persists Monobank notification toggle', () => {
  assert.equal(DEFAULT_AUTOBACKUP_PATH, 'Neuromint/neuromint-auto-backup.json');

  const store = new Map<string, string>();
  const origLocalStorage = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };

  try {
    assert.equal(loadMonobankNotificationsEnabled(), false);
    saveMonobankNotificationsEnabled(true);
    assert.equal(loadMonobankNotificationsEnabled(), true);
    saveMonobankNotificationsEnabled(false);
    assert.equal(loadMonobankNotificationsEnabled(), false);
  } finally {
    if (origLocalStorage === undefined) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage?: unknown }).localStorage = origLocalStorage;
    }
  }
});
