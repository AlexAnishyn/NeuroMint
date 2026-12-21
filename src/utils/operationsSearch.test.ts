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
    date: '2026-12-01', // Tuesday (start of month)
  },
  {
    id: '2',
    title: 'Аренда квартиры центр',
    amount: 14000,
    currency: 'UAH',
    amountUAH: 14000,
    type: 'expense',
    category: '🏠 Жильё',
    date: '2026-12-05', // Saturday (weekend, start of month)
  },
  {
    id: '3',
    title: 'Капучино и круассан',
    amount: 450,
    currency: 'UAH',
    amountUAH: 450,
    type: 'expense',
    category: '☕ Кафе',
    date: '2026-12-12', // Saturday (weekend, mid month)
  },
  {
    id: '4',
    title: 'Супермаркет Сильпо продукты',
    amount: 5200,
    currency: 'UAH',
    amountUAH: 5200,
    type: 'expense',
    category: '🛒 Продукты',
    date: '2026-12-15', // Tuesday (mid month)
  },
  {
    id: '5',
    title: 'Заправка ОККО бензин',
    amount: 2100,
    currency: 'UAH',
    amountUAH: 2100,
    type: 'expense',
    category: '🚗 Транспорт',
    date: '2026-12-22', // Tuesday (end of month)
  },
  {
    id: '6',
    title: 'Подписка Spotify',
    amount: 5,
    currency: 'USD',
    amountUAH: 206,
    type: 'expense',
    category: '🎬 Развлечения',
    date: '2026-12-26', // Saturday (weekend, end of month)
  },
];

describe('operationsSearch', () => {
  it('returns all transactions for empty or whitespace query', () => {
    assert.equal(filterTransactionsBySearch(TXS, '', 'ru', 'UAH', RATES).length, TXS.length);
    assert.equal(filterTransactionsBySearch(TXS, '   ', 'ru', 'UAH', RATES).length, TXS.length);
  });

  it('matches comments with partial strings, inflections, and typos', () => {
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'бенз', 'ru', 'UAH', RATES).map((t) => t.id),
      ['5']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'капуччино', 'ru', 'UAH', RATES).map((t) => t.id),
      ['3']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'супермаркит', 'ru', 'UAH', RATES).map((t) => t.id),
      ['4']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'квартиру', 'ru', 'UAH', RATES).map((t) => t.id),
      ['2']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'жилье', 'ru', 'UAH', RATES).map((t) => t.id),
      ['2']
    );
  });

  it('matches localized categories, amounts, currencies, and comparison filters', () => {
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'cafe', 'ru', 'UAH', RATES).map((t) => t.id),
      ['3']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, '14 000', 'ru', 'UAH', RATES).map((t) => t.id),
      ['2']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, '>10000', 'ru', 'UAH', RATES).map((t) => t.id),
      ['1', '2']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'транспорт 2100', 'ru', 'UAH', RATES).map((t) => t.id),
      ['5']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, 'usd', 'ru', 'UAH', RATES).map((t) => t.id),
      ['6']
    );
    assert.deepEqual(
      filterTransactionsBySearch(TXS, '15.12', 'ru', 'UAH', RATES).map((t) => t.id),
      ['4']
    );
  });

  it('understands vague descriptive voice queries (concepts, filler words, approximate amounts, largest/smallest, time cues)', () => {
    // Conversational vague query for car/fuel without saying "бензин" or "ОККО"
    const carQuery = filterTransactionsBySearch(
      TXS,
      'найди где я вроде тратил на машину',
      'ru',
      'UAH',
      RATES
    );
    assert.deepEqual(carQuery.map((t) => t.id), ['5']);

    // Vague food/eating out query
    const eatQuery = filterTransactionsBySearch(
      TXS,
      'покажи что-то вкусное поесть примерно 500',
      'ru',
      'UAH',
      RATES
    );
    assert.deepEqual(eatQuery.map((t) => t.id), ['3']);

    // Approximate spoken number ("около двух тысяч" -> matches 2100)
    const approxQuery = filterTransactionsBySearch(
      TXS,
      'кажется около двух тысяч',
      'ru',
      'UAH',
      RATES
    );
    assert.deepEqual(approxQuery.map((t) => t.id), ['5']);

    // Largest expense intent ("куда ушли самые большие деньги" / "самый большой расход")
    const biggestExpense = filterTransactionsBySearch(
      TXS,
      'самый большой расход',
      'ru',
      'UAH',
      RATES
    );
    assert.equal(biggestExpense[0]?.id, '2');
    assert.ok(biggestExpense.every((t) => t.type === 'expense'));

    // Spoken range + income intent ("сколько я заработал")
    const incomeIntent = filterTransactionsBySearch(
      TXS,
      'покажи сколько я заработал',
      'ru',
      'UAH',
      RATES
    );
    assert.deepEqual(incomeIntent.map((t) => t.id), ['1']);

    // Part of month + concept ("в конце месяца на дорогу")
    const endOfMonthCar = filterTransactionsBySearch(
      TXS,
      'в конце месяца на дорогу',
      'ru',
      'UAH',
      RATES
    );
    assert.deepEqual(endOfMonthCar.map((t) => t.id), ['5']);

    // Weekend expenses ("траты на выходных")
    const weekendExpenses = filterTransactionsBySearch(
      TXS,
      'траты на выходных',
      'ru',
      'UAH',
      RATES
    );
    assert.deepEqual(weekendExpenses.map((t) => t.id), ['2', '3', '6']);
  });

  it('finds matching records across Cyrillic and Latin scripts, phonetics, and wrong keyboard layout', () => {
    const mixedTxs: Transaction[] = [
      ...TXS,
      {
        id: '7',
        title: 'Арвут доставка',
        amount: 650,
        currency: 'UAH',
        amountUAH: 650,
        type: 'expense',
        category: '🛒 Продукты',
        date: '2026-12-18',
      },
      {
        id: '8',
        title: 'Arvut order #42',
        amount: 820,
        currency: 'UAH',
        amountUAH: 820,
        type: 'expense',
        category: '🛒 Продукты',
        date: '2026-12-19',
      },
    ];

    // Cyrillic query "Арвут" pulls BOTH "Арвут доставка" AND "Arvut order #42"
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'Арвут', 'ru', 'UAH', RATES).map((t) => t.id),
      ['7', '8']
    );

    // Latin query "arvut" pulls BOTH "Арвут доставка" AND "Arvut order #42"
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'arvut', 'ru', 'UAH', RATES).map((t) => t.id),
      ['7', '8']
    );

    // Partial prefix across scripts ("арв" / "arv") pulls both
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'арв', 'ru', 'UAH', RATES).map((t) => t.id),
      ['7', '8']
    );
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'arv', 'ru', 'UAH', RATES).map((t) => t.id),
      ['7', '8']
    );

    // Wrong keyboard layout ("fhden" = "арвут" on EN keyboard) pulls both
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'fhden', 'ru', 'UAH', RATES).map((t) => t.id),
      ['7', '8']
    );

    // Latin transliteration of Cyrillic items ("silpo" -> "Супермаркет Сильпо", "okko" -> "Заправка ОККО")
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'silpo', 'ru', 'UAH', RATES).map((t) => t.id),
      ['4']
    );
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'okko', 'ru', 'UAH', RATES).map((t) => t.id),
      ['5']
    );

    // Cyrillic transliteration of Latin items ("спотифай" -> "Подписка Spotify")
    assert.deepEqual(
      filterTransactionsBySearch(mixedTxs, 'спотифай', 'ru', 'UAH', RATES).map((t) => t.id),
      ['6']
    );
  });
});

