import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, balances, monthSummary, budgetStatus } from '../src/store.js';

test('saldo dan ringkasan bulanan', () => {
  const s = defaultState();
  s.accounts.find((a) => a.id === 'bca').initial = 100_000;
  s.transactions = [
    { type: 'income', amount: 1_000_000, accountId: 'bni', categoryId: 'gaji', date: '2026-12-01' },
    { type: 'transfer', amount: 300_000, fromAccountId: 'bni', toAccountId: 'bca', date: '2026-12-02' },
    { type: 'expense', amount: 50_000, accountId: 'bca', categoryId: 'makan', date: '2026-12-03' },
    { type: 'expense', amount: 20_000, accountId: 'bca', categoryId: 'makan', date: '2026-11-30' },
  ];
  const b = balances(s);
  assert.equal(b.bni, 700_000);
  assert.equal(b.bca, 330_000);
  const m = monthSummary(s, '2026-12');
  assert.deepEqual([m.income, m.expense, m.net], [1_000_000, 50_000, 950_000]);
  assert.equal(m.byCategory.makan, 50_000);
});

test('status budget', () => {
  assert.equal(budgetStatus(50, 100).level, 'ok');
  assert.equal(budgetStatus(80, 100).level, 'warn');
  assert.equal(budgetStatus(101, 100).level, 'over');
  assert.equal(budgetStatus(10, 0), null);
});
