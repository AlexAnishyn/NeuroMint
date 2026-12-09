import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDemoMonobankClientInfo,
  buildDemoMonobankStatement,
  convertMonobankStatementToTransactions,
  formatMonobankAccountLabel,
  isValidMonobankTokenFormat,
  mapMonobankItemToCategory,
  maskMonobankToken,
  mergeMonobankTransactions,
  pickDefaultMonobankAccountId,
} from './monobankSync';

const RATES = { USD: 41.5, EUR: 45.2, RUB: 0.47 };

test('validates and masks Monobank personal API tokens safely', () => {
  assert.equal(isValidMonobankTokenFormat('short'), false);
  assert.equal(isValidMonobankTokenFormat('has space in middle 1234567890123456'), false);
  assert.equal(isValidMonobankTokenFormat('uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n'), true);

  const masked = maskMonobankToken('uX9kL2mN8pQ4rS7tV1wY5zA3bC6dE9fG2hJ4kM8n');
  assert.equal(masked, 'uX9k••••••kM8n');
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

test('converts Monobank minor-unit statement items and deduplicates cleanly on repeated syncs', () => {
  const nowMs = new Date('2026-12-09T12:00:00Z').getTime();
  const demoItems = buildDemoMonobankStatement(nowMs);
  const txs = convertMonobankStatementToTransactions(demoItems, 980, RATES);

  assert.equal(txs.length, 5);
  assert.equal(txs[0].id, 'mono_demo_tx_silpo_1');
  assert.equal(txs[0].amount, 845);
  assert.equal(txs[0].type, 'expense');
  assert.equal(txs[0].category, '🛒 Продукты');
  assert.equal(txs[4].type, 'income');
  assert.equal(txs[4].amount, 312);
  assert.equal(txs[4].category, '📈 Инвестиции');

  // First merge adds all 5
  const first = mergeMonobankTransactions([], txs);
  assert.equal(first.addedCount, 5);
  assert.equal(first.skippedCount, 0);
  assert.equal(first.merged.length, 5);

  // Second merge adds 0 and skips all 5 (zero duplicates!)
  const second = mergeMonobankTransactions(first.merged, txs);
  assert.equal(second.addedCount, 0);
  assert.equal(second.skippedCount, 5);
  assert.equal(second.merged.length, 5);
});

test('formats Monobank accounts cleanly and picks primary UAH Black card by default', () => {
  const info = buildDemoMonobankClientInfo('ru');
  assert.equal(pickDefaultMonobankAccountId(info.accounts), 'demo_black_uah');
  assert.equal(formatMonobankAccountLabel(info.accounts[0], 'ru'), 'Чёрная карта ₴ •••• 4821');
  assert.equal(formatMonobankAccountLabel(info.accounts[1], 'uk'), 'Біла картка ₴ •••• 9034');
});
