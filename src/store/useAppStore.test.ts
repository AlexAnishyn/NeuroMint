import assert from 'node:assert/strict';
import test from 'node:test';
import { useAppStore } from './useAppStore';
import type { Transaction, UtilityRecord } from '../types';

test('useAppStore supports functional updaters and applies Dexie IndexedDB hydration cleanly', () => {
  const prevState = useAppStore.getState();

  const sampleTx: Transaction = {
    id: 'tx_store_1',
    title: 'Silpo',
    amount: 420,
    currency: 'UAH',
    amountUAH: 420,
    type: 'expense',
    category: '🛒 Продукты',
    date: '2026-12-20',
  };

  useAppStore.getState().setTransactions([sampleTx]);
  assert.equal(useAppStore.getState().transactions.length, 1);
  assert.equal(useAppStore.getState().isDemoSeed, false);

  useAppStore.getState().setTransactions((prev) => [
    ...prev,
    { ...sampleTx, id: 'tx_store_2', title: 'Arvut', amount: 1500, amountUAH: 1500 },
  ]);
  assert.equal(useAppStore.getState().transactions.length, 2);

  // Search & tab filter actions
  useAppStore.getState().setOpsSearchQuery('arvut');
  assert.equal(useAppStore.getState().opsSearchQuery, 'arvut');

  const restoredUtil: UtilityRecord = {
    id: 'util_db_1',
    title: 'Электроэнергия',
    date: '2026-11-15',
    service: 'electricity',
    amount: 950,
    currency: 'UAH',
    amountUAH: 950,
  };

  useAppStore.getState().applyDbHydration({
    source: 'indexeddb',
    transactions: [{ ...sampleTx, id: 'tx_from_idb', title: 'Restored from IndexedDB' }],
    utilities: [restoredUtil],
  });

  const hydrated = useAppStore.getState();
  assert.equal(hydrated.dbHydrated, true);
  assert.equal(hydrated.transactions.length, 1);
  assert.equal(hydrated.transactions[0].id, 'tx_from_idb');
  assert.equal(hydrated.utilities.length, 1);
  assert.equal(hydrated.utilities[0].id, 'util_db_1');

  // Restore store snapshot
  useAppStore.setState(prevState);
});
