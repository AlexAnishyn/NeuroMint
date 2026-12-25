import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_LOCALSTORAGE_MIRROR_BYTES,
  computeCollectionDiff,
  safeMirrorToLocalStorage,
} from './appDb';

interface TestRow {
  id: string;
  title: string;
  amount: number;
}

test('computeCollectionDiff produces minimal incremental puts and deletes', () => {
  const initial: TestRow[] = [
    { id: '1', title: 'Coffee', amount: 85 },
    { id: '2', title: 'Bread', amount: 40 },
    { id: '3', title: 'Taxi', amount: 220 },
  ];

  // First sync (prevHashes === null) marks all rows as puts and zero deletes
  const first = computeCollectionDiff<TestRow>(null, initial);
  assert.equal(first.toPut.length, 3);
  assert.equal(first.toDeleteIds.length, 0);
  assert.equal(first.nextHashes.size, 3);

  // Identical array produces zero puts and zero deletes
  const unchanged = computeCollectionDiff<TestRow>(first.nextHashes, initial);
  assert.equal(unchanged.toPut.length, 0);
  assert.equal(unchanged.toDeleteIds.length, 0);

  // Modify row 2, delete row 3, add row 4
  const next: TestRow[] = [
    { id: '1', title: 'Coffee', amount: 85 },
    { id: '2', title: 'Artisan Bread', amount: 55 },
    { id: '4', title: 'Rent', amount: 12000 },
  ];
  const delta = computeCollectionDiff<TestRow>(first.nextHashes, next);
  assert.deepEqual(
    delta.toPut.map((r) => r.id),
    ['2', '4'],
    'Only modified and newly added items should be queued for bulkPut'
  );
  assert.deepEqual(delta.toDeleteIds, ['3'], 'Removed items should be queued for bulkDelete');
  assert.equal(delta.nextHashes.size, 3);
});

test('safeMirrorToLocalStorage writes small payloads and skips payloads exceeding MAX_LOCALSTORAGE_MIRROR_BYTES', () => {
  const origLS = (globalThis as unknown as { localStorage?: unknown }).localStorage;
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };

  try {
    const okSmall = safeMirrorToLocalStorage('test_small', [{ id: '1', title: 'ok' }]);
    assert.equal(okSmall, true);
    assert.ok(store.has('test_small'));

    const hugeStr = 'x'.repeat(MAX_LOCALSTORAGE_MIRROR_BYTES + 100);
    const okHuge = safeMirrorToLocalStorage('test_huge', { blob: hugeStr });
    assert.equal(okHuge, false, 'Oversized payload must bypass localStorage and rely on Dexie IndexedDB');
    assert.equal(store.has('test_huge'), false);
  } finally {
    (globalThis as unknown as { localStorage?: unknown }).localStorage = origLS;
  }
});
