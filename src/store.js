// Penyimpanan data di HP (localStorage) dan perhitungan saldo/budget.

import { ACCOUNTS, INCOME_CATEGORIES, EXPENSE_CATEGORIES } from './data.js';

const KEY = 'catatan-keuangan-v1';

export function defaultState() {
  return {
    version: 1,
    accounts: ACCOUNTS.map((a) => ({ ...a, initial: 0 })),
    incomeCategories: INCOME_CATEGORIES.map((c) => ({ ...c })),
    expenseCategories: EXPENSE_CATEGORIES.map((c) => ({ ...c })),
    transactions: [],
    budgets: {},
    learned: { income: {}, expense: {} },
    setupDone: false,
  };
}

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    return defaultState();
  }
}

export function save(state, storage = globalThis.localStorage) {
  storage?.setItem(KEY, JSON.stringify(state));
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function monthKey(date) {
  return date.slice(0, 7); // 'YYYY-MM'
}

export function balances(state) {
  const bal = Object.fromEntries(state.accounts.map((a) => [a.id, Number(a.initial) || 0]));
  for (const t of state.transactions) {
    if (t.type === 'income') bal[t.accountId] = (bal[t.accountId] ?? 0) + t.amount;
    else if (t.type === 'expense') bal[t.accountId] = (bal[t.accountId] ?? 0) - t.amount;
    else if (t.type === 'transfer') {
      bal[t.fromAccountId] = (bal[t.fromAccountId] ?? 0) - t.amount;
      bal[t.toAccountId] = (bal[t.toAccountId] ?? 0) + t.amount;
    }
  }
  return bal;
}

export function monthSummary(state, month) {
  let income = 0;
  let expense = 0;
  const byCategory = {};
  for (const t of state.transactions) {
    if (monthKey(t.date) !== month) continue;
    if (t.type === 'income') income += t.amount;
    if (t.type === 'expense') {
      expense += t.amount;
      byCategory[t.categoryId] = (byCategory[t.categoryId] ?? 0) + t.amount;
    }
  }
  return { income, expense, net: income - expense, byCategory };
}

// Status budget satu kategori: 'ok' (<80%), 'warn' (80-100%), 'over' (>100%).
export function budgetStatus(spent, limit) {
  if (!limit) return null;
  const pct = spent / limit;
  return { pct, level: pct > 1 ? 'over' : pct >= 0.8 ? 'warn' : 'ok' };
}

export function exportJson(state) {
  return JSON.stringify(state, null, 2);
}

export function importJson(text) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.transactions) || !Array.isArray(data.accounts)) {
    throw new Error('File backup tidak valid');
  }
  return { ...defaultState(), ...data };
}
