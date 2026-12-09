import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction } from '../types';
import { filterTransactionsBySearch } from './operationsSearch';

const RATES: ExchangeRates = { USD: 41.2, EUR: 44.5, RUB: 0.43 };

const TXS: Transaction[] = [
  {
    id: '1',
    title: 'Зарплата за ноябрь',
    amount: 45000,
    currency: 'UAH',
    amountUAH: 45000,
    type: 'income',
    category: '💼 Зарплата',
    date: '2026-12-01',
  },
  {
    id: '2',
    title: 'Аренда квартиры центр',
    amount: 14000,
    currency: 'UAH',
    amountUAH: 14000,
    type: 'expense',
    category: '🏠 Жильё',
    date: '2026-12-02',
  },
  {
    id: '3',
    title: 'Капучино и круассан',
    amount: 450,
    currency: 'UAH',
    amountUAH: 450,
    type: 'expense',
    category: '☕ Кафе',
    date: '2026-12-03',
  },
  {
    id: '4',
    title: 'Супермаркет Сильпо продукты',
    amount: 5200,
    currency: 'UAH',
    amountUAH: 5200,
    type: 'expense',
    category: '🛒 Продукты',
    date: '2026-12-04',
  },
  {
    id: '5',
    title: 'Заправка ОККО бензин',
    amount: 2100,
    currency: 'UAH',
    amountUAH: 2100,
    type: 'expense',
    category: '🚗 Транспорт',
    date: '2026-12-05',
  },
  {
    id: '6',
    title: 'Подписка Spotify',
    amount: 5,
    currency: 'USD',
    amountUAH: 206,
    type: 'expense',
    category: '🎬 Развлечения',
    date: '2026-12-06',
  },
];

describe('operationsSearch', () => {
  it('returns all transactions for empty or whitespace query', () => {
    assert.equal(filterTransactionsBySearch(TXS, '', 'ru', 'UAH', RATES).length, TXS.length);
    assert.equal(filterTransactionsBySearch(TXS, '   ', 'ru', 'UAH', RATES).length, TXS.length);
  });

  it('matches comments with partial strings, inflections, and typos', () => {
    // Partial stem
    const fuel = filterTransactionsBySearch(TXS, 'бенз', 'ru', 'UAH', RATES);
    assert.deepEqual(fuel.map((t) => t.id), ['5']);

    // Typo tolerance ("капуччино" -> "капучино", "супермаркит" -> "супермаркет")
    const coffee = filterTransactionsBySearch(TXS, 'капуччино', 'ru', 'UAH', RATES);
    assert.deepEqual(coffee.map((t) => t.id), ['3']);

    const market = filterTransactionsBySearch(TXS, 'супермаркит', 'ru', 'UAH', RATES);
    assert.deepEqual(market.map((t) => t.id), ['4']);

    // Inflection ("квартиру" -> "квартиры", "жилье" -> "жильё")
    const rent = filterTransactionsBySearch(TXS, 'квартиру', 'ru', 'UAH', RATES);
    assert.deepEqual(rent.map((t) => t.id), ['2']);

    const housing = filterTransactionsBySearch(TXS, 'жилье', 'ru', 'UAH', RATES);
    assert.deepEqual(housing.map((t) => t.id), ['2']);
  });

  it('matches localized categories, amounts, currencies, and comparison filters', () => {
    // Category search in English even when UI is Russian
    const cafeEn = filterTransactionsBySearch(TXS, 'cafe', 'ru', 'UAH', RATES);
    assert.deepEqual(cafeEn.map((t) => t.id), ['3']);

    // Amount search with space separator ("14 000")
    const amt = filterTransactionsBySearch(TXS, '14 000', 'ru', 'UAH', RATES);
    assert.deepEqual(amt.map((t) => t.id), ['2']);

    // Comparison operator ">10000"
    const big = filterTransactionsBySearch(TXS, '>10000', 'ru', 'UAH', RATES);
    assert.deepEqual(big.map((t) => t.id), ['1', '2']);

    // Multi-token combined query (category + amount)
    const combo = filterTransactionsBySearch(TXS, 'транспорт 2100', 'ru', 'UAH', RATES);
    assert.deepEqual(combo.map((t) => t.id), ['5']);

    // Currency code search
    const usd = filterTransactionsBySearch(TXS, 'usd', 'ru', 'UAH', RATES);
    assert.deepEqual(usd.map((t) => t.id), ['6']);

    // Date search (DD.MM)
    const byDate = filterTransactionsBySearch(TXS, '04.12', 'ru', 'UAH', RATES);
    assert.deepEqual(byDate.map((t) => t.id), ['4']);
  });
});
