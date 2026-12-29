import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MONOBANK_AUTOSYNC_CARD_INTERVAL_MS,
  MONOBANK_RATE_LIMIT_MS,
  buildMonobankAlertsEnabledNotificationPayload,
  buildMonobankNotificationPayload,
  computeAutoSyncFromSec,
  computeMonobankOwnBalance,
  computeMonobankPeriodFromSec,
  convertMonobankStatementToTransactions,
  convertNativePendingItemsToTransactions,
  convertNativePendingItemsToTransactionsSync,
  dedupeUnnotifiedTransactions,
  fetchMonobankStatement,
  filterAndSortMonobankAccounts,
  formatMonobankAccountLabel,
  formatMonobankOwnBalance,
  isValidMonobankTokenFormat,
  isValidMonobankWebhookUrl,
  mapMonobankItemToCategory,
  maskMonobankToken,
  mergeMonobankTransactions,
  pickDefaultSelectedAccountIds,
  pickNextAccountForAutoSync,
  registerMonobankWebhook,
  resolveMonobankNotificationChannel,
  stripLegacyDemoMonobankTransactions,
  summarizeMonobankSyncResult,
  type MonobankAccount,
  type MonobankSavedConfig,
  type MonobankStatementItem,
  type NativeMonobankPendingItem,
} from './monobankSync';
import {
  STORAGE_KEY_MONO_NOTIF_ENABLED,
  ackNativeMonobankPending,
  getNativeMonobankBgStatus,
  openNativeMonobankBgSettings,
  syncNativeMonobankBackground,
} from './autoBackup';
import { useAppStore } from '../store/useAppStore';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

const SAMPLE_ACCOUNTS: MonobankAccount[] = [
  {
    id: 'acc_empty_tech',
    currencyCode: 980,
    balance: 0,
    creditLimit: 0,
    maskedPan: [],
    type: 'eAid',
  },
  {
    id: 'acc_usd_1',
    currencyCode: 840,
    balance: 150000,
    creditLimit: 0,
    maskedPan: ['444111******7712'],
    type: 'black',
  },
  {
    id: 'acc_white_uah',
    currencyCode: 980,
    balance: 640000,
    creditLimit: 0,
    maskedPan: ['444111******9034'],
    type: 'white',
  },
  {
    id: 'acc_black_uah',
    currencyCode: 980,
    balance: 5485000, // 54,850 UAH total including 30,000 credit limit => 24,850 own funds
    creditLimit: 3000000,
    maskedPan: ['537541******4821'],
    type: 'black',
  },
];

test('validates and masks Monobank personal API tokens safely', () => {
  assert.equal(isValidMonobankTokenFormat('short'), false);
  assert.equal(isValidMonobankTokenFormat('has space in middle 1234567890123456'), false);
  assert.equal(isValidMonobankTokenFormat('uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n'), true);

  const masked = maskMonobankToken('uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n');
  assert.equal(masked, 'uX9k••••••kM8n');
});

test('filters out empty technical accounts, sorts primary cards first, and calculates own balance without credit limit', () => {
  const sorted = filterAndSortMonobankAccounts(SAMPLE_ACCOUNTS);
  assert.equal(sorted.length, 3, 'Empty technical account with no PAN/balance should be filtered out');
  assert.equal(sorted[0].id, 'acc_black_uah');
  assert.equal(sorted[1].id, 'acc_usd_1');
  assert.equal(sorted[2].id, 'acc_white_uah');

  assert.equal(computeMonobankOwnBalance(sorted[0]), 24850);
  assert.ok(formatMonobankOwnBalance(sorted[0]).includes('₴'));
  assert.equal(formatMonobankAccountLabel(sorted[0], 'ru'), 'Чёрная карта ₴ •••• 4821');
  assert.equal(formatMonobankAccountLabel(sorted[2], 'uk'), 'Біла картка ₴ •••• 9034');

  const defaultSelected = pickDefaultSelectedAccountIds(sorted);
  assert.deepEqual(defaultSelected, ['acc_black_uah', 'acc_usd_1', 'acc_white_uah']);
});

test('maps Monobank MCC codes and cashback/income descriptions to exact NeuroMint categories', () => {
  assert.equal(mapMonobankItemToCategory({ mcc: 5411, description: 'Сільпо' }, 'expense'), '🛒 Продукты');
  assert.equal(mapMonobankItemToCategory({ mcc: 5814, description: 'Aroma Kava' }, 'expense'), '☕ Кафе');
  assert.equal(mapMonobankItemToCategory({ mcc: 5541, description: 'WOG' }, 'expense'), '🚗 Транспорт');
  assert.equal(mapMonobankItemToCategory({ mcc: 5912, description: 'Аптека' }, 'expense'), '💊 Здоровье');
  assert.equal(mapMonobankItemToCategory({ mcc: 4900, description: 'Коммуналка' }, 'expense'), '🏠 Жильё');
  assert.equal(mapMonobankItemToCategory({ mcc: 7832, description: 'Multiplex' }, 'expense'), '🎮 Развлечения');
  assert.equal(
    mapMonobankItemToCategory({ mcc: 4829, description: 'Виведення кешбеку Monobank' }, 'income'),
    '📈 Инвестиции'
  );
  assert.equal(
    mapMonobankItemToCategory({ mcc: 4829, description: 'Зарахування зарплати' }, 'income'),
    '💰 Зарплата'
  );
});

test('converts UAH and foreign-currency (PLN) statements accurately and purges legacy demo rows', () => {
  const nowSec = Math.floor(new Date('2026-12-09T12:00:00Z').getTime() / 1000);
  const uahItems: MonobankStatementItem[] = [
    { id: 'real_tx_1', time: nowSec - 3600, description: 'Сільпо', mcc: 5411, amount: -84500, currencyCode: 980 },
    { id: 'real_tx_2', time: nowSec - 7200, description: 'Виведення кешбеку', mcc: 4829, amount: 31200, currencyCode: 980 },
  ];
  const uahTxs = convertMonobankStatementToTransactions(uahItems, 980, RATES);
  assert.equal(uahTxs.length, 2);
  assert.equal(uahTxs[0].amount, 845);
  assert.equal(uahTxs[0].currency, 'UAH');
  assert.equal(uahTxs[0].amountUAH, 845);
  assert.equal(uahTxs[1].type, 'income');

  // PLN card (ISO 985) must convert via EUR rather than being treated as 1:1 UAH
  const plnItems: MonobankStatementItem[] = [
    { id: 'pln_tx_1', time: nowSec - 1800, description: 'Biedronka', mcc: 5411, amount: -10000, currencyCode: 985 },
  ];
  const plnTxs = convertMonobankStatementToTransactions(plnItems, 985, RATES);
  assert.equal(plnTxs.length, 1);
  assert.equal(plnTxs[0].currency, 'EUR');
  assert.ok(plnTxs[0].amountUAH > 900 && plnTxs[0].amountUAH < 1200, '100 PLN should convert to ~1050 UAH');
  assert.ok(plnTxs[0].title.includes('100 PLN'));

  // Legacy demo transactions must be stripped cleanly
  const withLegacyDemo = [
    {
      id: 'mono_demo_tx_silpo_1',
      title: 'Fake demo',
      amount: 845,
      currency: 'UAH' as const,
      amountUAH: 845,
      type: 'expense' as const,
      category: '🛒 Продукты',
      date: '2026-12-08',
    },
    ...uahTxs,
  ];
  const cleaned = stripLegacyDemoMonobankTransactions(withLegacyDemo);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned.some((t) => t.id.startsWith('mono_demo_')), false);

  // Deduplication on repeated merge
  const first = mergeMonobankTransactions(withLegacyDemo, uahTxs);
  assert.equal(first.merged.length, 2);
  assert.equal(first.addedCount, 0);
  assert.equal(first.skippedCount, 2);
});

test('pickNextAccountForAutoSync respects 62s rate limit and round-robins across multiple selected cards', () => {
  const baseMs = 1_765_000_000_000;
  const sorted = filterAndSortMonobankAccounts(SAMPLE_ACCOUNTS);
  const cfg: MonobankSavedConfig = {
    connected: true,
    clientName: 'User',
    accounts: sorted,
    selectedAccountIds: ['acc_black_uah', 'acc_white_uah'],
    autoSync: true,
    syncDays: 14,
    rememberToken: true,
    token: 'uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n',
    lastApiCallAt: baseMs,
    cardLastSynced: { acc_black_uah: baseMs },
  };

  // Within 62s cooldown -> waits instead of hitting 429
  const blocked = pickNextAccountForAutoSync(cfg, baseMs + 20_000);
  assert.equal(blocked.account, null);
  assert.ok(blocked.waitMs > 40_000);

  // After 62s cooldown -> picks the unsynced 2nd card (acc_white_uah)
  const ready = pickNextAccountForAutoSync(cfg, baseMs + MONOBANK_RATE_LIMIT_MS + 1000);
  assert.equal(ready.account?.id, 'acc_white_uah');
  assert.equal(ready.waitMs, 0);

  // Disabled autoSync -> returns null
  const disabled = pickNextAccountForAutoSync({ ...cfg, autoSync: false }, baseMs + 500_000);
  assert.equal(disabled.account, null);
});

test('automatically translates Ukrainian Monobank operations to Russian when lang is ru and preserves Ukrainian when lang is uk', () => {
  const nowSec = Math.floor(new Date('2026-12-09T12:00:00Z').getTime() / 1000);
  const items: MonobankStatementItem[] = [
    {
      id: 'uk_tx_1',
      time: nowSec - 600,
      description: 'Переказ на картку',
      comment: 'Подарунок на день народження',
      mcc: 4829,
      amount: -150000,
      currencyCode: 980,
    },
    {
      id: 'uk_tx_2',
      time: nowSec - 1200,
      description: 'Виведення кешбеку',
      mcc: 4829,
      amount: 24500,
      currencyCode: 980,
    },
    {
      id: 'uk_tx_3',
      time: nowSec - 1800,
      description: 'Сільпо',
      comment: 'Овочі та хліб додому',
      mcc: 5411,
      amount: -62000,
      currencyCode: 980,
    },
    {
      id: 'uk_tx_4',
      time: nowSec - 2400,
      description: 'Оплата комунальних послуг',
      mcc: 4900,
      amount: -210000,
      currencyCode: 980,
    },
    {
      id: 'uk_tx_5',
      time: nowSec - 3000,
      description: 'Зарахування зарплати',
      mcc: 4829,
      amount: 4200000,
      currencyCode: 980,
    },
  ];

  const ruTxs = convertMonobankStatementToTransactions(items, 980, RATES, 'ru');
  assert.equal(ruTxs[0].title, 'Перевод на карту · Подарок на день рождения');
  assert.equal(ruTxs[1].title, 'Вывод кэшбэка');
  assert.equal(ruTxs[1].category, '📈 Инвестиции');
  assert.equal(ruTxs[2].title, 'Сильпо · Овощи и хлеб домой');
  assert.equal(ruTxs[2].category, '🛒 Продукты');
  assert.equal(ruTxs[3].title, 'Оплата коммунальных услуг');
  assert.equal(ruTxs[3].category, '🏠 Жильё');
  assert.equal(ruTxs[4].title, 'Зачисление зарплаты');
  assert.equal(ruTxs[4].category, '💰 Зарплата');

  // Ukrainian UI keeps original Ukrainian strings untouched
  const ukTxs = convertMonobankStatementToTransactions(items, 980, RATES, 'uk');
  assert.equal(ukTxs[0].title, 'Переказ на картку · Подарунок на день народження');
  assert.equal(ukTxs[1].title, 'Виведення кешбеку');
  assert.equal(ukTxs[2].title, 'Сільпо · Овочі та хліб додому');
  assert.equal(ukTxs[3].title, 'Оплата комунальних послуг');
});

test('summarizeMonobankSyncResult clearly reports initial sync loaded, up_to_date, empty, and error states', () => {
  const loaded = summarizeMonobankSyncResult(
    {
      lastSyncStatus: 'loaded',
      lastSyncedAdded: 14,
      lastSyncedTotal: 14,
      lastSyncedCardLabel: 'Чёрная карта ₴ •••• 4821',
      lastSyncedPeriodDays: 14,
      lastSyncedAt: '2026-12-10T10:15:00.000Z',
      syncDays: 14,
    },
    'ru'
  );
  assert.equal(loaded.tone, 'success');
  assert.ok(loaded.headline.includes('+14'));
  assert.ok(loaded.detail.includes('Чёрная карта ₴ •••• 4821'));

  const upToDate = summarizeMonobankSyncResult(
    {
      lastSyncStatus: 'up_to_date',
      lastSyncedAdded: 0,
      lastSyncedTotal: 9,
      lastSyncedPeriodDays: 14,
      lastSyncedAt: '2026-12-10T10:16:00.000Z',
      syncDays: 14,
    },
    'ru'
  );
  assert.equal(upToDate.tone, 'info');
  assert.ok(upToDate.headline.includes('9'));

  const empty = summarizeMonobankSyncResult(
    {
      lastSyncStatus: 'empty',
      lastSyncedAdded: 0,
      lastSyncedTotal: 0,
      lastSyncedPeriodDays: 14,
      lastSyncedAt: '2026-12-10T10:17:00.000Z',
      syncDays: 14,
    },
    'ru'
  );
  assert.equal(empty.tone, 'warning');
  assert.ok(empty.headline.includes('14'));

  const failed = summarizeMonobankSyncResult(
    {
      lastSyncStatus: 'error',
      lastSyncError: 'Monobank разрешает обновлять данные раз в 60 секунд',
      syncDays: 14,
    },
    'ru'
  );
  assert.equal(failed.tone, 'error');
  assert.ok(failed.detail.includes('60 секунд'));

  // Live syncing state updates banner immediately
  const syncingLive = summarizeMonobankSyncResult(
    {
      lastSyncStatus: undefined,
      selectedAccountIds: ['acc_black_uah', 'acc_white_uah'],
      syncDays: 30,
    },
    'ru',
    { isSyncing: true, syncingCardLabel: 'Чёрная карта ₴ •••• 4821' }
  );
  assert.equal(syncingLive.tone, 'info');
  assert.ok(syncingLive.headline.includes('Загрузка операций'));
  assert.ok(syncingLive.detail.includes('30 дн.'));

  // Live active state after connecting key reflects monitored cards without requiring historical pull
  const liveReady = summarizeMonobankSyncResult(
    {
      lastSyncStatus: undefined,
      selectedAccountIds: ['acc_black_uah', 'acc_white_uah'],
      syncDays: 30,
    },
    'ru'
  );
  assert.equal(liveReady.tone, 'success');
  assert.ok(liveReady.detail.includes('2 карт.'));
});

test('pickNextAccountForAutoSync immediately starts live monitoring once API key is connected', () => {
  const nowMs = 1_765_000_000_000;
  const sorted = filterAndSortMonobankAccounts(SAMPLE_ACCOUNTS);
  const freshlyConnected: MonobankSavedConfig = {
    connected: true,
    clientName: 'User',
    accounts: sorted,
    selectedAccountIds: ['acc_black_uah', 'acc_white_uah'],
    autoSync: true,
    syncDays: 7,
    liveSinceSec: Math.floor(nowMs / 1000),
    rememberToken: true,
    token: 'uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n',
    cardLastSynced: {},
  };

  const result = pickNextAccountForAutoSync(freshlyConnected, nowMs);
  assert.equal(result.account?.id, 'acc_black_uah');
  assert.equal(result.waitMs, 0);
});

test('auto-categorizes Donate, Lent, Borrowed, and popular Ukrainian/international brands accurately', () => {
  assert.equal(
    mapMonobankItemToCategory({ description: 'Повернись живим донат на ЗСУ', mcc: 4829 }, 'expense'),
    '💛 Донат'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'Одолжил другу до зарплаты', mcc: 4829 }, 'expense'),
    '🤝 Одолжил'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'Взяв у борг на ремонт', mcc: 4829 }, 'income'),
    '💳 Взял в долг'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'АТБ Маркет №142', mcc: 5411 }, 'expense'),
    '🛒 Продукты'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'Uklon Kyiv', mcc: 4121 }, 'expense'),
    '🚗 Транспорт'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'Аптека АНЦ', mcc: 5912 }, 'expense'),
    '💊 Здоровье'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'Netflix.com', mcc: 5815 }, 'expense'),
    '🎮 Развлечения'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'McDonalds Kyiv', mcc: 5814 }, 'expense'),
    '☕ Кафе'
  );
  assert.equal(
    mapMonobankItemToCategory({ description: 'Kyivstar Internet', mcc: 4814 }, 'expense'),
    '🏠 Жильё'
  );
});

test('computeMonobankPeriodFromSec anchors to local calendar midnight so 1-day and 3-day pulls always include yesterday morning', () => {
  // Simulate today at 22:30 local time
  const todayLateEvening = new Date(2026, 11, 13, 22, 30, 0).getTime();
  const yesterdayEarlyMorningSec = Math.floor(new Date(2026, 11, 12, 0, 5, 0).getTime() / 1000);
  const threeDaysAgoEarlyMorningSec = Math.floor(new Date(2026, 11, 10, 0, 5, 0).getTime() / 1000);

  const from1Day = computeMonobankPeriodFromSec(1, todayLateEvening);
  assert.ok(
    from1Day <= yesterdayEarlyMorningSec,
    `1-day window (from=${from1Day}) MUST include yesterday 00:05 (${yesterdayEarlyMorningSec})`
  );

  const from3Days = computeMonobankPeriodFromSec(3, todayLateEvening);
  assert.ok(
    from3Days <= threeDaysAgoEarlyMorningSec,
    `3-day window (from=${from3Days}) MUST include 3 days ago 00:05 (${threeDaysAgoEarlyMorningSec})`
  );

  // 30-day window stays safely within Monobank's strict 31-day API limit (2,682,000s)
  const from30Days = computeMonobankPeriodFromSec(30, todayLateEvening);
  const nowSec = Math.floor(todayLateEvening / 1000);
  assert.ok(nowSec - from30Days <= 2_682_000, '30-day window must never exceed Monobank 31-day max');
});

test('fetchMonobankStatement omits /{to} so Monobank returns all operations up to authoritative server time', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  globalThis.fetch = (async (input: string | URL | Request) => {
    capturedUrl = String(input);
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    await fetchMonobankStatement('uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n', 'acc_black', 1);
    assert.match(
      capturedUrl,
      /^https:\/\/api\.monobank\.ua\/personal\/statement\/acc_black\/\d+$/,
      `Live statement URL should omit /{to} (got ${capturedUrl})`
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('pickNextAccountForAutoSync supports immediate resume checks (minCardAgeMs=0) and reports exact waitMs until next due card', () => {
  const baseMs = 1_765_000_000_000;
  const sorted = filterAndSortMonobankAccounts(SAMPLE_ACCOUNTS);
  const cfg: MonobankSavedConfig = {
    connected: true,
    clientName: 'User',
    accounts: sorted,
    selectedAccountIds: ['acc_black_uah'],
    autoSync: true,
    syncDays: 7,
    rememberToken: true,
    token: 'uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n',
    lastApiCallAt: baseMs - 100_000,
    cardLastSynced: { acc_black_uah: baseMs - 20_000 },
  };

  // Normal cadence: card was synced 20s ago (< 65s interval) -> reports exact waitMs instead of 0
  const normal = pickNextAccountForAutoSync(cfg, baseMs);
  assert.equal(normal.account, null);
  assert.ok(
    normal.waitMs > 0 && normal.waitMs <= MONOBANK_AUTOSYNC_CARD_INTERVAL_MS,
    `Expected positive waitMs <= ${MONOBANK_AUTOSYNC_CARD_INTERVAL_MS}, got ${normal.waitMs}`
  );

  // Resume / launch immediate mode (minCardAgeMs = 0) -> picks card immediately since 62s API cooldown elapsed
  const immediate = pickNextAccountForAutoSync(cfg, baseMs, 0);
  assert.equal(immediate.account?.id, 'acc_black_uah');
  assert.equal(immediate.waitMs, 0);
});

test('computeAutoSyncFromSec keeps a 6-hour overlap behind last card sync while respecting liveSinceSec floor', () => {
  const nowSec = 1_765_500_000;
  const liveSinceSec = nowSec - 12 * 3600; // connected 12 hours ago
  const cardLastMs = (nowSec - 180) * 1000; // synced 3 minutes ago

  const fromSec = computeAutoSyncFromSec(liveSinceSec, cardLastMs, nowSec);
  // Must look back ~6 hours before cardLastMs so delayed authorizations/holds are NEVER skipped
  assert.ok(nowSec - fromSec >= 5.5 * 3600, `Expected >=5.5h lookback, got ${nowSec - fromSec}s`);
  assert.ok(fromSec >= liveSinceSec - 300, 'Must not look back past liveSinceSec safety floor');

  // When connected only 10 minutes ago, clamp cleanly near liveSinceSec - 300 (never pulls old history)
  const freshLiveSince = nowSec - 600;
  const freshFrom = computeAutoSyncFromSec(freshLiveSince, cardLastMs, nowSec);
  assert.equal(freshFrom, freshLiveSince - 300);
});

test('convertNativePendingItemsToTransactions converts queued Android background items into localized NeuroMint transactions', async () => {
  const nowSec = Math.floor(new Date('2026-12-14T15:00:00Z').getTime() / 1000);
  const pending: NativeMonobankPendingItem[] = [
    {
      id: 'bg_tx_uah_1',
      time: nowSec - 90,
      description: 'Сільпо',
      mcc: 5411,
      amount: -32500,
      currencyCode: 980,
      accountCurrencyCode: 980,
      accountId: 'acc_black_uah',
    },
    {
      id: 'bg_tx_usd_1',
      time: nowSec - 120,
      description: 'OpenAI',
      mcc: 5817,
      amount: -2000,
      currencyCode: 840,
      accountCurrencyCode: 840,
      accountId: 'acc_usd_1',
    },
  ];

  const txs = await convertNativePendingItemsToTransactions(pending, RATES, 'ru');
  assert.equal(txs.length, 2);
  const uahTx = txs.find((t) => t.id === 'mono_bg_tx_uah_1');
  const usdTx = txs.find((t) => t.id === 'mono_bg_tx_usd_1');
  assert.ok(uahTx);
  assert.equal(uahTx.amount, 325);
  assert.equal(uahTx.currency, 'UAH');
  assert.equal(uahTx.category, '🛒 Продукты');
  assert.ok(usdTx);
  assert.equal(usdTx.amount, 20);
  assert.equal(usdTx.currency, 'USD');
});

test('buildMonobankNotificationPayload formats concise single and batched notifications without redundant NeuroMint boilerplate', () => {
  const single = buildMonobankNotificationPayload(
    [
      {
        id: 'mono_1',
        title: 'Aroma Kava',
        amount: 145,
        currency: 'UAH',
        amountUAH: 145,
        type: 'expense',
        category: '☕ Кафе',
        date: '2026-12-14',
      },
    ],
    'ru'
  );
  assert.ok(single);
  assert.equal(single.isIncome, false);
  assert.equal(single.subText, 'Monobank');
  assert.ok(single.title.startsWith('💸 ') && single.title.includes('145 ₴') && single.title.includes('Aroma Kava'));
  assert.equal(single.body, '☕ Кафе 🌿');
  assert.equal(/neuromint|добавлено в|автоматически/i.test(single.body), false);

  const singleNoCat = buildMonobankNotificationPayload(
    [
      {
        id: 'mono_no_cat',
        title: 'АТБ',
        amount: 210,
        currency: 'UAH',
        amountUAH: 210,
        type: 'expense',
        category: '',
        date: '2026-12-14',
      },
    ],
    'ru'
  );
  assert.ok(singleNoCat);
  assert.equal(singleNoCat.body, '💳 Расход 🌿');
  assert.equal(/neuromint|добавлено в|автоматически/i.test(singleNoCat.body), false);

  const batch = buildMonobankNotificationPayload(
    [
      {
        id: 'mono_2',
        title: 'Зарплата',
        amount: 25000,
        currency: 'UAH',
        amountUAH: 25000,
        type: 'income',
        category: '💰 Зарплата',
        date: '2026-12-14',
      },
      {
        id: 'mono_3',
        title: 'Кэшбэк',
        amount: 320,
        currency: 'UAH',
        amountUAH: 320,
        type: 'income',
        category: '📈 Инвестиции',
        date: '2026-12-14',
      },
    ],
    'ru'
  );
  assert.ok(batch);
  assert.equal(batch.isIncome, true);
  assert.equal(batch.count, 2);
  assert.ok(batch.title.startsWith('⚡ ') && batch.title.includes('+2'));
  assert.ok(batch.body.endsWith('🌿'));
});

test('resolveMonobankNotificationChannel ensures exactly 1 in-app alert when open, 1 system notification when closed, and 0 duplicates on drain', () => {
  // Launching / active in foreground -> ONLY in-app banner (never duplicate system notification)
  assert.equal(
    resolveMonobankNotificationChannel({
      source: 'foreground_poll',
      isAppVisible: true,
      systemNotificationsEnabled: true,
    }),
    'in_app'
  );

  // Hidden / closed -> ONLY OS system notification when enabled
  assert.equal(
    resolveMonobankNotificationChannel({
      source: 'foreground_poll',
      isAppVisible: false,
      systemNotificationsEnabled: true,
    }),
    'system'
  );

  // Background drain of items that ALREADY triggered a system notification while closed -> silent import
  assert.equal(
    resolveMonobankNotificationChannel({
      source: 'background_drain',
      isAppVisible: true,
      alreadyNotifiedInBg: true,
      systemNotificationsEnabled: true,
    }),
    'none'
  );

  // Background drain of items NOT notified while closed -> single in-app banner on launch
  assert.equal(
    resolveMonobankNotificationChannel({
      source: 'background_drain',
      isAppVisible: true,
      alreadyNotifiedInBg: false,
      systemNotificationsEnabled: true,
    }),
    'in_app'
  );

  // Session deduplicator prevents double-alerting the same tx across rapid focus/resume events
  const seen = new Set<string>();
  const sample = [
    {
      id: 'mono_tx_99',
      title: 'Silpo',
      amount: 350,
      currency: 'UAH' as const,
      amountUAH: 350,
      type: 'expense' as const,
      category: '🛒 Продукты',
      date: '2026-12-24',
    },
  ];
  assert.equal(dedupeUnnotifiedTransactions(sample, seen).length, 1);
  assert.equal(dedupeUnnotifiedTransactions(sample, seen).length, 0);
});

test('syncNativeMonobankBackground preserves true liveSinceSec, decouples background polling from notifications flag, and sends accountCurrencies + knownIds', () => {
  const posted: string[] = [];
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origLocalStorage = (globalThis as unknown as { localStorage?: unknown }).localStorage;

  const store = new Map<string, string>([[STORAGE_KEY_MONO_NOTIF_ENABLED, '0']]);
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };
  (globalThis as unknown as { window: unknown }).window = {
    NeuroMintMonobankBg: {
      postMessage: (msg: string) => posted.push(msg),
    },
  };

  try {
    const sorted = filterAndSortMonobankAccounts(SAMPLE_ACCOUNTS);
    const originalLiveSince = 1_765_000_000;
    const cfg: MonobankSavedConfig = {
      connected: true,
      clientName: 'User',
      accounts: sorted,
      selectedAccountIds: ['acc_black_uah', 'acc_usd_1'],
      autoSync: true,
      syncDays: 7,
      liveSinceSec: originalLiveSince,
      rememberToken: true,
      token: 'uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n',
      lastApiCallAt: 1_765_050_000_000,
      cardLastSynced: { acc_black_uah: 1_765_050_000_000 },
    };

    syncNativeMonobankBackground(cfg, 'ru', ['mono_abc123', 'manual_999', 'mono_def456']);
    assert.equal(posted.length, 1);
    const payload = JSON.parse(posted[0]);
    assert.equal(payload.action, 'configure');
    assert.equal(payload.enabled, true, 'Background sync must stay active even when notifications toggle is off');
    assert.equal(payload.notificationsEnabled, false);
    assert.equal(
      payload.liveSinceSec,
      originalLiveSince,
      'Must preserve original liveSinceSec instead of overwriting with cardLastSynced'
    );
    assert.deepEqual(payload.accountCurrencies, { acc_black_uah: 980, acc_usd_1: 840 });
    assert.deepEqual(payload.knownIds, ['abc123', 'def456']);
  } finally {
    (globalThis as unknown as { window?: unknown }).window = origWindow;
    (globalThis as unknown as { localStorage?: unknown }).localStorage = origLocalStorage;
  }
});

test('isValidMonobankWebhookUrl validates https URLs and registerMonobankWebhook posts to /personal/webhook', async () => {
  assert.equal(isValidMonobankWebhookUrl(''), true, 'Empty string clears webhook');
  assert.equal(isValidMonobankWebhookUrl('https://mono-relay.example.workers.dev/webhook'), true);
  assert.equal(isValidMonobankWebhookUrl('http://insecure.example.com/hook'), false);
  assert.equal(isValidMonobankWebhookUrl('not-a-url'), false);

  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedMethod = '';
  let capturedBody = '';
  let capturedToken = '';

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedMethod = init?.method || '';
    capturedBody = String(init?.body || '');
    capturedToken = String((init?.headers as Record<string, string>)?.['X-Token'] || '');
    return new Response(JSON.stringify({ status: 'ok' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const token = 'uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n';
    const result = await registerMonobankWebhook(
      token,
      'https://mono-relay.example.workers.dev/webhook'
    );
    assert.equal(result.webHookUrl, 'https://mono-relay.example.workers.dev/webhook');
    assert.equal(capturedUrl, 'https://api.monobank.ua/personal/webhook');
    assert.equal(capturedMethod, 'POST');
    assert.equal(capturedToken, token);
    assert.deepEqual(JSON.parse(capturedBody), {
      webHookUrl: 'https://mono-relay.example.workers.dev/webhook',
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('buildMonobankAlertsEnabledNotificationPayload builds authentic confirmation alert without test wording', () => {
  for (const lang of ['ru', 'uk', 'en'] as const) {
    const payload = buildMonobankAlertsEnabledNotificationPayload(lang);
    assert.equal(payload.subText, 'Monobank');
    assert.equal(payload.count, 1);
    assert.equal(payload.isIncome, true);
    assert.equal(payload.merchant, payload.title);
    assert.ok(payload.title.length > 10);
    assert.ok(payload.body.length > 10);
    const combined = `${payload.title} ${payload.body} ${payload.amountText} ${payload.subText}`.toLowerCase();
    assert.equal(combined.includes('тест'), false, `Must not contain Russian/Ukrainian test label (${lang})`);
    assert.equal(combined.includes('test'), false, `Must not contain English test label (${lang})`);
  }
  const ru = buildMonobankAlertsEnabledNotificationPayload('ru');
  assert.equal(ru.title, '🔔 Уведомления о новых операциях подключены');
  assert.ok(ru.body.endsWith('🌿'));
});

test('syncNativeMonobankBackground keeps background polling armed when notifications are enabled even if autoSync is toggled off', () => {
  const posted: string[] = [];
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origLocalStorage = (globalThis as unknown as { localStorage?: unknown }).localStorage;

  const store = new Map<string, string>([[STORAGE_KEY_MONO_NOTIF_ENABLED, '1']]);
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };
  (globalThis as unknown as { window: unknown }).window = {
    NeuroMintMonobankBg: {
      postMessage: (msg: string) => posted.push(msg),
    },
  };

  try {
    const sorted = filterAndSortMonobankAccounts(SAMPLE_ACCOUNTS);
    const cfg: MonobankSavedConfig = {
      connected: true,
      clientName: 'User',
      accounts: sorted,
      selectedAccountIds: ['acc_black_uah'],
      autoSync: false,
      syncDays: 7,
      liveSinceSec: 1_765_000_000,
      rememberToken: true,
      token: 'uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n',
    };

    syncNativeMonobankBackground(cfg, 'ru', ['mono_tx_1']);
    assert.equal(posted.length, 1);
    const payload = JSON.parse(posted[0]);
    assert.equal(payload.enabled, true, 'Background polling must remain enabled whenever OS notifications are active');
    assert.equal(payload.notificationsEnabled, true);
  } finally {
    (globalThis as unknown as { window?: unknown }).window = origWindow;
    (globalThis as unknown as { localStorage?: unknown }).localStorage = origLocalStorage;
  }
});

test('getNativeMonobankBgStatus and openNativeMonobankBgSettings gracefully bridge Android status and return null/false on web', async () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;

  // Web fallback (no Android bridge)
  (globalThis as unknown as { window: unknown }).window = {};
  try {
    const webStatus = await getNativeMonobankBgStatus();
    assert.equal(webStatus, null);
    assert.equal(openNativeMonobankBgSettings(), false);

    // Simulated Android WebView bridge
    const messages: string[] = [];
    const mockWin: Record<string, unknown> = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      NeuroMintMonobankBg: {
        postMessage: (msg: string) => {
          messages.push(msg);
          const parsed = JSON.parse(msg);
          if (parsed.action === 'getBgStatus' && typeof mockWin.__nmMonoBgStatusResolve === 'function') {
            (mockWin.__nmMonoBgStatusResolve as (reqId: string, res: unknown) => void)(parsed.reqId, {
              notificationsGranted: true,
              batteryOptIgnored: false,
              exactAlarmsAllowed: true,
              enabled: true,
            });
          }
        },
      },
    };
    (globalThis as unknown as { window: unknown }).window = mockWin;

    const status = await getNativeMonobankBgStatus();
    assert.deepEqual(status, {
      notificationsGranted: true,
      batteryOptIgnored: false,
      exactAlarmsAllowed: true,
      enabled: true,
    });
    assert.equal(openNativeMonobankBgSettings(), true);
    assert.equal(JSON.parse(messages[messages.length - 1]).action, 'openBgSettings');
  } finally {
    (globalThis as unknown as { window?: unknown }).window = origWindow;
  }
});

test('convertNativePendingItemsToTransactionsSync converts closed-app operations instantaneously without network calls', () => {
  const pending: NativeMonobankPendingItem[] = [
    {
      id: 'bg_mama_600',
      time: Math.floor(new Date(2026, 11, 29, 11, 6, 0).getTime() / 1000),
      description: 'Мама',
      mcc: 4829,
      amount: -60000,
      currencyCode: 980,
      accountCurrencyCode: 980,
      accountId: 'acc_black_uah',
      notifiedInBg: true,
    },
  ];
  const txs = convertNativePendingItemsToTransactionsSync(pending, RATES, 'ru');
  assert.equal(txs.length, 1);
  assert.equal(txs[0].id, 'mono_bg_mama_600');
  assert.equal(txs[0].amount, 600);
  assert.equal(txs[0].type, 'expense');
  assert.equal(txs[0].currency, 'UAH');
  assert.equal(txs[0].date, '2026-12-29');
});

test('ackNativeMonobankPending posts ackPending with trimmed raw IDs only when Android bridge is active', () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const messages: string[] = [];
  (globalThis as unknown as { window: unknown }).window = {
    NeuroMintMonobankBg: {
      postMessage: (msg: string) => {
        messages.push(msg);
      },
    },
  };
  try {
    ackNativeMonobankPending([' bg_1 ', '', 'bg_2']);
    assert.equal(messages.length, 1);
    assert.deepEqual(JSON.parse(messages[0]), {
      action: 'ackPending',
      ids: ['bg_1', 'bg_2'],
    });

    ackNativeMonobankPending(['  ']);
    assert.equal(messages.length, 1);
  } finally {
    (globalThis as unknown as { window?: unknown }).window = origWindow;
  }
});

test('applyDbHydration preserves startup-drained Monobank operations instead of wiping them with yesterday IndexedDB snapshot', () => {
  const prevTxs = useAppStore.getState().transactions;
  const yesterdayTx = {
    id: 'tx_yesterday_1',
    title: 'Продукты',
    amount: 250,
    currency: 'UAH' as const,
    amountUAH: 250,
    type: 'expense' as const,
    category: '🛒 Продукты',
    date: '2026-12-28',
  };
  const freshBgMonoTx = {
    id: 'mono_bg_mama_600',
    title: 'Мама',
    amount: 600,
    currency: 'UAH' as const,
    amountUAH: 600,
    type: 'expense' as const,
    category: '📦 Прочее',
    date: '2026-12-29',
  };

  try {
    useAppStore.getState().setTransactions([freshBgMonoTx, yesterdayTx]);

    useAppStore.getState().applyDbHydration({
      source: 'indexeddb',
      transactions: [yesterdayTx],
    });

    const afterIds = useAppStore.getState().transactions.map((t) => t.id);
    assert.ok(afterIds.includes('mono_bg_mama_600'), 'startup-drained mono operation must survive IndexedDB hydration');
    assert.ok(afterIds.includes('tx_yesterday_1'), 'hydrated transactions must remain present');
    assert.equal(afterIds[0], 'mono_bg_mama_600', 'newest date stays first');
  } finally {
    useAppStore.getState().setTransactions(prevTxs);
  }
});







