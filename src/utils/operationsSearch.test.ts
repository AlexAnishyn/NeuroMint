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

  it('expands broad semantic queries like "расходы на питание" across literal hits, groceries, cafes, and individual food items without false positives', () => {
    const richTxs: Transaction[] = [
      {
        id: 'food_literal',
        title: 'Питание в столовой',
        amount: 260,
        currency: 'UAH',
        amountUAH: 260,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-02',
      },
      {
        id: 'grocery_cat',
        title: 'Сильпо',
        amount: 1450,
        currency: 'UAH',
        amountUAH: 1450,
        type: 'expense',
        category: '🛒 Продукты',
        date: '2026-12-03',
      },
      {
        id: 'grocery_store_other',
        title: 'АТБ вечерняя закупка',
        amount: 640,
        currency: 'UAH',
        amountUAH: 640,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-04',
      },
      {
        id: 'food_items_1',
        title: 'Хлеб, молоко, сыр',
        amount: 310,
        currency: 'UAH',
        amountUAH: 310,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-05',
      },
      {
        id: 'food_items_2',
        title: 'Курица и яйца на базаре',
        amount: 420,
        currency: 'UAH',
        amountUAH: 420,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-06',
      },
      {
        id: 'food_items_3',
        title: 'Помидоры, огурцы, яблоки, гречка',
        amount: 380,
        currency: 'UAH',
        amountUAH: 380,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-07',
      },
      {
        id: 'cafe_cat',
        title: 'Бизнес-ланч и кофе',
        amount: 390,
        currency: 'UAH',
        amountUAH: 390,
        type: 'expense',
        category: '☕ Кафе',
        date: '2026-12-08',
      },
      {
        id: 'pizza_other',
        title: 'Пицца доставка Glovo',
        amount: 550,
        currency: 'UAH',
        amountUAH: 550,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-09',
      },
      // Must NOT match "расходы на питание"
      {
        id: 'income_salary',
        title: 'Зарплата',
        amount: 50000,
        currency: 'UAH',
        amountUAH: 50000,
        type: 'income',
        category: '💰 Зарплата',
        date: '2026-12-01',
      },
      {
        id: 'util_water',
        title: 'Вода по счетчику',
        amount: 480,
        currency: 'UAH',
        amountUAH: 480,
        type: 'expense',
        category: '💡 Коммуналка',
        date: '2026-12-10',
      },
      {
        id: 'car_oil',
        title: 'Замена масла и фильтра',
        amount: 3200,
        currency: 'UAH',
        amountUAH: 3200,
        type: 'expense',
        category: '🚗 Транспорт',
        date: '2026-12-11',
      },
      {
        id: 'metro_ride',
        title: 'Поездка в метро',
        amount: 16,
        currency: 'UAH',
        amountUAH: 16,
        type: 'expense',
        category: '🚗 Транспорт',
        date: '2026-12-12',
      },
      {
        id: 'health_pharmacy',
        title: 'Аптека витамины и таблетки',
        amount: 720,
        currency: 'UAH',
        amountUAH: 720,
        type: 'expense',
        category: '💊 Здоровье',
        date: '2026-12-13',
      },
      {
        id: 'health_dentist',
        title: 'Стоматолог лечение зуба',
        amount: 2500,
        currency: 'UAH',
        amountUAH: 2500,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-14',
      },
      {
        id: 'lawyer_not_rice',
        title: 'Консультация юриста',
        amount: 1500,
        currency: 'UAH',
        amountUAH: 1500,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-12-15',
      },
    ];

    const expectedAllFoodIds = [
      'food_literal',
      'grocery_cat',
      'grocery_store_other',
      'food_items_1',
      'food_items_2',
      'food_items_3',
      'cafe_cat',
      'pizza_other',
    ];

    // Broad RU query "расходы на питание" pulls literal "Питание", "🛒 Продукты", supermarkets,
    // individual food items ("хлеб, молоко, сыр", "курица и яйца", "помидоры..."), AND cafes/pizza,
    // while strictly excluding income, utility water, car oil, metro ride, health, and "юрист" (not "рис"!)
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'расходы на питание', 'ru', 'UAH', RATES).map((t) => t.id),
      expectedAllFoodIds
    );

    // Ukrainian broad query "витрати на харчування" & English "food" work identically
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'витрати на харчування', 'uk', 'UAH', RATES).map((t) => t.id),
      expectedAllFoodIds
    );
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'food', 'en', 'UAH', RATES).map((t) => t.id),
      expectedAllFoodIds
    );

    // "продукты" pulls groceries category, supermarkets, and individual grocery items (excluding cafe-only)
    const groceriesIds = filterTransactionsBySearch(richTxs, 'продукты', 'ru', 'UAH', RATES).map((t) => t.id);
    assert.ok(groceriesIds.includes('grocery_cat'));
    assert.ok(groceriesIds.includes('grocery_store_other'));
    assert.ok(groceriesIds.includes('food_items_1'));
    assert.ok(groceriesIds.includes('food_items_2'));
    assert.ok(groceriesIds.includes('food_items_3'));
    assert.ok(!groceriesIds.includes('cafe_cat'));
    assert.ok(!groceriesIds.includes('util_water'));
    assert.ok(!groceriesIds.includes('car_oil'));

    // Combining broad + narrow ("питание в кафе" or "продукты сильпо") narrows accurately
    const cafeOnlyIds = filterTransactionsBySearch(richTxs, 'питание в кафе', 'ru', 'UAH', RATES).map((t) => t.id);
    assert.ok(cafeOnlyIds.includes('cafe_cat'));
    assert.ok(cafeOnlyIds.includes('pizza_other'));
    assert.ok(!cafeOnlyIds.includes('food_items_1'));

    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'продукты сильпо', 'ru', 'UAH', RATES).map((t) => t.id),
      ['grocery_cat']
    );

    // Specific item/store queries stay precise (do NOT over-expand to every grocery record)
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'хлеб', 'ru', 'UAH', RATES).map((t) => t.id),
      ['food_items_1']
    );
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'сильпо', 'ru', 'UAH', RATES).map((t) => t.id),
      ['grocery_cat']
    );

    // Other broad semantic domains work just as cleanly:
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'расходы на здоровье', 'ru', 'UAH', RATES).map((t) => t.id),
      ['health_pharmacy', 'health_dentist']
    );
    assert.deepEqual(
      filterTransactionsBySearch(richTxs, 'расходы на транспорт', 'ru', 'UAH', RATES).map((t) => t.id),
      ['car_oil', 'metro_ride']
    );
  });

  it('matches Russian/Ukrainian personal name declensions like "Дима" -> "Диме"/"Димой"/"Димы"/"Диму" and "Оля" -> "Оле"', () => {
    const nameTxs: Transaction[] = [
      {
        id: 'd1',
        title: 'Перевод Диме на карту',
        amount: 1500,
        currency: 'UAH',
        amountUAH: 1500,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-01-10',
      },
      {
        id: 'd2',
        title: 'Расчет с Димой за ремонт',
        amount: 3200,
        currency: 'UAH',
        amountUAH: 3200,
        type: 'expense',
        category: '🏠 Жильё',
        date: '2026-02-14',
      },
      {
        id: 'd3',
        title: 'Подарок для Димы',
        amount: 900,
        currency: 'UAH',
        amountUAH: 900,
        type: 'expense',
        category: '🎁 Подарки',
        date: '2026-03-08',
      },
      {
        id: 'd4',
        title: 'Отдал Диму долг',
        amount: 2000,
        currency: 'UAH',
        amountUAH: 2000,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-04-02',
      },
      {
        id: 'd5',
        title: 'Transfer Dima',
        amount: 500,
        currency: 'UAH',
        amountUAH: 500,
        type: 'expense',
        category: '📦 Прочие расходы',
        date: '2026-04-12',
      },
      {
        id: 'o1',
        title: 'Перевод Оле за билеты',
        amount: 800,
        currency: 'UAH',
        amountUAH: 800,
        type: 'expense',
        category: '🎬 Развлечения',
        date: '2026-04-15',
      },
      {
        id: 'unrelated',
        title: 'Диван в гостиную',
        amount: 12000,
        currency: 'UAH',
        amountUAH: 12000,
        type: 'expense',
        category: '🏠 Жильё',
        date: '2026-04-16',
      },
    ];

    assert.deepEqual(
      filterTransactionsBySearch(nameTxs, 'Дима', 'ru', 'UAH', RATES).map((t) => t.id),
      ['d1', 'd2', 'd3', 'd4', 'd5']
    );
    assert.deepEqual(
      filterTransactionsBySearch(nameTxs, 'расходы Дима', 'ru', 'UAH', RATES).map((t) => t.id),
      ['d1', 'd2', 'd3', 'd4', 'd5']
    );
    assert.deepEqual(
      filterTransactionsBySearch(nameTxs, 'Оля', 'ru', 'UAH', RATES).map((t) => t.id),
      ['o1']
    );
  });
});



