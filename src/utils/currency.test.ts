import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction } from '../types';
import {
  formatMoney,
  sumTransactionsInCurrency,
  txAmountInCurrency,
  txAmountUAH,
} from './currency';

const LIVE_RATES: ExchangeRates = { USD: 42.5, EUR: 46.0, RUB: 0.45 };

const USD_INCOME: Transaction = {
  id: 'usd-1',
  title: 'Контракт в долларах',
  amount: 1000,
  currency: 'USD',
  // Simulate an older cached amountUAH saved when USD rate was 41.5
  amountUAH: 41500,
  type: 'income',
  category: '💼 Зарплата',
  date: '2026-12-05',
};

const UAH_INCOME: Transaction = {
  id: 'uah-1',
  title: 'Премия в гривне',
  amount: 42500,
  currency: 'UAH',
  amountUAH: 42500,
  type: 'income',
  category: '💼 Зарплата',
  date: '2026-12-05',
};

const UAH_EXPENSE: Transaction = {
  id: 'uah-2',
  title: 'Продукты',
  amount: 8500,
  currency: 'UAH',
  amountUAH: 8500,
  type: 'expense',
  category: '🛒 Продукты',
  date: '2026-12-05',
};

test('USD record saved inside UAH mode stays exact 1000 USD when switching to USD regardless of rate changes', () => {
  // Exact native USD amount — zero conversion drift even though cached amountUAH was 41500 vs live 42.5
  assert.equal(txAmountInCurrency(USD_INCOME, 'USD', LIVE_RATES), 1000);

  // Even via UAH round-trip used by charts/hero, txAmountUAH reflects current live rate so USD stays exact 1000
  const uahVal = txAmountUAH(USD_INCOME, LIVE_RATES);
  assert.equal(uahVal, 42500);
  assert.equal(formatMoney(uahVal, 'ru', 'USD', LIVE_RATES, false), '1\u00a0000 $');
});

test('Mixed UAH + USD transactions convert only UAH entries when switching display currency to USD', () => {
  const mixed = [USD_INCOME, UAH_INCOME, UAH_EXPENSE];

  // In USD mode: 1000 USD stays 1000 USD; 42500 UAH -> 1000 USD; 8500 UAH -> 200 USD
  const inUsd = sumTransactionsInCurrency(mixed, 'USD', LIVE_RATES);
  assert.equal(inUsd.income, 2000);
  assert.equal(inUsd.expense, 200);
  assert.equal(inUsd.net, 1800);

  // In UAH mode: 42500 UAH stays 42500 UAH; 1000 USD -> 42500 UAH; 8500 UAH stays 8500 UAH
  const inUah = sumTransactionsInCurrency(mixed, 'UAH', LIVE_RATES);
  assert.equal(inUah.income, 85000);
  assert.equal(inUah.expense, 8500);
  assert.equal(inUah.net, 76500);
});
