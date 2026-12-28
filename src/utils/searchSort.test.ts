import assert from 'node:assert/strict';
import test from 'node:test';
import { sortSearchItems, type SearchSortAccessors } from './searchSort';

interface SampleItem {
  id: string;
  date: string;
  amount: number;
  title: string;
}

const ITEMS: SampleItem[] = [
  { id: 'a1', date: '2025-03-10', amount: 150, title: 'Кофе' },
  { id: 'a3', date: '2026-01-15', amount: 420, title: 'АТБ продукты' },
  { id: 'a2', date: '2026-01-15', amount: 80, title: 'Метро' },
  { id: 'a4', date: '2024-11-02', amount: 420, title: 'бензин' },
];

const ACCESSORS: SearchSortAccessors<SampleItem> = {
  getDate: (x) => x.date,
  getAmount: (x) => x.amount,
  getTitle: (x) => x.title,
  getId: (x) => x.id,
};

test('sortSearchItems supports all 5 sort modes deterministically without mutating input', () => {
  const snapshot = ITEMS.map((x) => x.id);

  const byDateDesc = sortSearchItems(ITEMS, 'date_desc', ACCESSORS);
  assert.deepEqual(
    byDateDesc.map((x) => x.id),
    ['a3', 'a2', 'a1', 'a4']
  );

  // Already-sorted fast path produces identical order and a fresh array
  const fastPath = sortSearchItems(byDateDesc, 'date_desc', ACCESSORS);
  assert.notEqual(fastPath, byDateDesc);
  assert.deepEqual(
    fastPath.map((x) => x.id),
    ['a3', 'a2', 'a1', 'a4']
  );

  const byDateAsc = sortSearchItems(ITEMS, 'date_asc', ACCESSORS);
  assert.deepEqual(
    byDateAsc.map((x) => x.id),
    ['a4', 'a1', 'a2', 'a3']
  );

  const byAmtDesc = sortSearchItems(ITEMS, 'amount_desc', ACCESSORS);
  assert.deepEqual(
    byAmtDesc.map((x) => x.id),
    ['a3', 'a4', 'a1', 'a2']
  );

  const byAmtAsc = sortSearchItems(ITEMS, 'amount_asc', ACCESSORS);
  assert.deepEqual(
    byAmtAsc.map((x) => x.id),
    ['a2', 'a1', 'a3', 'a4']
  );

  const byTitleAsc = sortSearchItems(ITEMS, 'title_asc', ACCESSORS);
  assert.deepEqual(
    byTitleAsc.map((x) => x.id),
    ['a3', 'a4', 'a1', 'a2']
  );

  assert.deepEqual(
    ITEMS.map((x) => x.id),
    snapshot
  );
});

test('sortSearchItems sorts 5,000 All-Time items quickly without localeCompare bottleneck', () => {
  const big: SampleItem[] = [];
  for (let i = 0; i < 5000; i += 1) {
    const year = 2020 + (i % 7);
    const month = String((i % 12) + 1).padStart(2, '0');
    const day = String((i % 28) + 1).padStart(2, '0');
    big.push({
      id: `tx_${String(i).padStart(5, '0')}`,
      date: `${year}-${month}-${day}`,
      amount: ((i * 73) % 5000) + 10,
      title: `Покупка ${i % 100}`,
    });
  }

  let getAmountCalls = 0;
  const t0 = performance.now();
  const sortedDate = sortSearchItems(big, 'date_desc', ACCESSORS);
  const t1 = performance.now();
  const sortedAmt = sortSearchItems(big, 'amount_desc', {
    ...ACCESSORS,
    getAmount: (x) => {
      getAmountCalls += 1;
      return x.amount;
    },
  });
  const t2 = performance.now();

  assert.equal(sortedDate.length, 5000);
  assert.ok(sortedDate[0].date >= sortedDate[4999].date);
  assert.equal(sortedAmt.length, 5000);
  assert.ok(sortedAmt[0].amount >= sortedAmt[4999].amount);
  // Schwartzian transform calls getAmount exactly N times (not O(N log N))
  assert.equal(getAmountCalls, 5000);
  assert.ok(t1 - t0 < 120, `date_desc took too long: ${(t1 - t0).toFixed(1)}ms`);
  assert.ok(t2 - t1 < 120, `amount_desc took too long: ${(t2 - t1).toFixed(1)}ms`);
});
