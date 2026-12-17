import {
  addMonths,
  monthEnd,
  monthOf,
  monthProgress,
  type Month,
} from '../../shared/dates';
import {
  UNCATEGORIZED,
  type Account,
  type Budget,
  type Category,
  type Connection,
  type Investment,
  type Transaction,
} from './types';

const round = (value: number) => Math.round(value * 100) / 100;

export function inMonth(tx: Transaction, month: Month): boolean {
  return monthOf(tx.date) === month;
}

/**
 * Income and spending of a month. Transfers (bill payments, moves between
 * own accounts, investments) stay out. Refunds on expense rows are positive,
 * so they lower spending.
 */
export function monthTotals(transactions: Transaction[], month: Month) {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (!inMonth(tx, month)) continue;
    if (tx.kind === 'income') income += tx.amount;
    else if (tx.kind === 'expense') expense -= tx.amount;
  }
  return {
    income: round(income),
    expense: round(expense),
    net: round(income - expense),
  };
}

export type CategoryTotal = {
  category: Category;
  total: number;
  share: number;
};

/** Spending (or income) per category, largest first, with each share. */
export function totalsByCategory(
  transactions: Transaction[],
  categories: Category[],
  months: Month[],
  kind: 'expense' | 'income' = 'expense',
): CategoryTotal[] {
  const wanted = new Set(months);
  const sums = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== kind || !wanted.has(monthOf(tx.date))) continue;
    const key = tx.categoryId ?? UNCATEGORIZED.id;
    const value = kind === 'expense' ? -tx.amount : tx.amount;
    sums.set(key, (sums.get(key) ?? 0) + value);
  }
  const byId = new Map(categories.map((c) => [c.id, c]));
  const rows = [...sums.entries()]
    .map(([id, total]) => ({
      category: byId.get(id) ?? UNCATEGORIZED,
      total: round(total),
    }))
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total);
  const sum = rows.reduce((acc, row) => acc + row.total, 0);
  return rows.map((row) => ({ ...row, share: sum > 0 ? row.total / sum : 0 }));
}

/** Keeps the largest `limit` rows and folds the rest into one "Outras". */
export function topWithRest(
  rows: CategoryTotal[],
  limit: number,
): CategoryTotal[] {
  if (rows.length <= limit + 1) return rows;
  const head = rows.slice(0, limit);
  const rest = rows.slice(limit);
  const total = round(rest.reduce((acc, row) => acc + row.total, 0));
  const share = rest.reduce((acc, row) => acc + row.share, 0);
  return [
    ...head,
    {
      category: {
        ...UNCATEGORIZED,
        id: 'rest',
        name: 'Outras',
        color: '#D8D5CE',
        icon: 'tag',
      },
      total,
      share,
    },
  ];
}

export type DayGroup = { date: string; total: number; items: Transaction[] };

/** Newest day first; each day's total counts what entered and left. */
export function groupByDay(transactions: Transaction[]): DayGroup[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of [...transactions].sort(compareNewestFirst)) {
    const list = groups.get(tx.date);
    if (list) list.push(tx);
    else groups.set(tx.date, [tx]);
  }
  return [...groups.entries()].map(([date, items]) => ({
    date,
    items,
    total: round(
      items
        .filter((tx) => tx.kind !== 'transfer')
        .reduce((acc, tx) => acc + tx.amount, 0),
    ),
  }));
}

export function compareNewestFirst(a: Transaction, b: Transaction): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

export type BudgetLine = {
  category: Category;
  limit: number;
  spent: number;
  ratio: number;
  remaining: number;
  /** over: limit passed; ahead: spending faster than the month goes by. */
  status: 'over' | 'ahead' | 'ok';
};

export function budgetLines(
  budgets: Budget[],
  categories: Category[],
  transactions: Transaction[],
  month: Month,
  day?: string,
): BudgetLine[] {
  const spentBy = new Map(
    totalsByCategory(transactions, categories, [month]).map((row) => [
      row.category.id,
      row.total,
    ]),
  );
  const progress = monthProgress(month, day);
  return budgets
    .map((budget) => {
      const category = categories.find((c) => c.id === budget.categoryId);
      if (!category) return null;
      const spent = spentBy.get(category.id) ?? 0;
      const ratio = budget.monthlyLimit > 0 ? spent / budget.monthlyLimit : 0;
      const status: BudgetLine['status'] =
        ratio > 1 ? 'over' : ratio > progress + 0.1 ? 'ahead' : 'ok';
      return {
        category,
        limit: budget.monthlyLimit,
        spent,
        ratio,
        remaining: round(budget.monthlyLimit - spent),
        status,
      };
    })
    .filter((line): line is BudgetLine => line !== null)
    .sort((a, b) => b.ratio - a.ratio);
}

export function budgetTotals(lines: BudgetLine[]) {
  const limit = round(lines.reduce((acc, line) => acc + line.limit, 0));
  const spent = round(lines.reduce((acc, line) => acc + line.spent, 0));
  return {
    limit,
    spent,
    available: round(limit - spent),
    ratio: limit > 0 ? spent / limit : 0,
  };
}

const MONEY_ACCOUNTS = new Set(['bank', 'cash']);

/** Money in checking accounts and cash. */
export function cashBalance(accounts: Account[]): number {
  return round(
    accounts
      .filter((a) => MONEY_ACCOUNTS.has(a.type))
      .reduce((acc, a) => acc + a.balance, 0),
  );
}

/** How much the account balances moved in a month (all kinds of rows). */
export function balanceChange(
  transactions: Transaction[],
  accounts: Account[],
  month: Month,
): number {
  const money = new Set(
    accounts.filter((a) => MONEY_ACCOUNTS.has(a.type)).map((a) => a.id),
  );
  return round(
    transactions
      .filter((tx) => money.has(tx.accountId) && inMonth(tx, month))
      .reduce((acc, tx) => acc + tx.amount, 0),
  );
}

/**
 * Month-end totals going back from today's total, undoing what moved in the
 * accounts since then. Investments have no history from Pluggy, so they
 * count at today's value: it is an estimate.
 */
export function patrimonyHistory(
  currentTotal: number,
  transactions: Transaction[],
  accounts: Account[],
  months: Month[],
): { month: Month; total: number }[] {
  const money = new Set(
    accounts.filter((a) => MONEY_ACCOUNTS.has(a.type)).map((a) => a.id),
  );
  const moves = transactions.filter((tx) => money.has(tx.accountId));
  return months.map((month) => {
    const end = monthEnd(month);
    const after = moves
      .filter((tx) => tx.date > end)
      .reduce((acc, tx) => acc + tx.amount, 0);
    return { month, total: round(currentTotal - after) };
  });
}

/** Installments already scheduled on a card, per month after `from`. */
export function futureInstallments(
  transactions: Transaction[],
  accountId: string,
  from: Month,
  count: number,
): { month: Month; total: number }[] {
  const latest = new Map<string, Transaction>();
  for (const tx of transactions) {
    if (tx.accountId !== accountId || tx.kind !== 'expense') continue;
    if (
      !tx.totalInstallments ||
      tx.totalInstallments < 2 ||
      !tx.installmentNumber
    )
      continue;
    const key = `${purchaseKey(tx.description)}|${tx.totalInstallments}|${Math.abs(tx.amount)}`;
    const seen = latest.get(key);
    if (!seen || (seen.installmentNumber ?? 0) < tx.installmentNumber)
      latest.set(key, tx);
  }
  const months = Array.from({ length: count }, (_, i) =>
    addMonths(from, i + 1),
  );
  const totals = new Map(months.map((m) => [m, 0]));
  for (const tx of latest.values()) {
    const remaining = (tx.totalInstallments ?? 0) - (tx.installmentNumber ?? 0);
    for (let k = 1; k <= remaining; k++) {
      const month = addMonths(monthOf(tx.date), k);
      if (totals.has(month))
        totals.set(month, totals.get(month)! + Math.abs(tx.amount));
    }
  }
  return months.map((month) => ({
    month,
    total: round(totals.get(month) ?? 0),
  }));
}

/** Description without the "3/10" or "PARC 03/10" installment marker. */
export function purchaseKey(description: string): string {
  return description
    .toLowerCase()
    .replace(/\b(parc(ela)?\.?\s*)?\d{1,2}\s*(\/|de)\s*\d{1,2}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The first words of a description, a good default for a rule pattern. */
export function suggestPattern(description: string): string {
  const words = description
    .toLowerCase()
    .replace(/[*#]/g, ' ')
    .replace(/\d{2,}/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  return words.slice(0, 2).join(' ').slice(0, 40);
}

/** Card purchases since the last bill closed. */
export function openCycle(
  transactions: Transaction[],
  account: Account,
  day: string,
): Transaction[] {
  const close = account.billCloseDate;
  // Pluggy gives the next closing date; the cycle began a month before it.
  let start: string;
  if (close && close >= day) {
    const prevMonth = addMonths(monthOf(close), -1);
    start = `${prevMonth}-${close.slice(8, 10)}`;
  } else if (close) {
    start = close;
  } else {
    start = `${monthOf(day)}-01`;
  }
  return transactions.filter(
    (tx) => tx.accountId === account.id && tx.date > start,
  );
}

/**
 * The cash account ("Dinheiro") has no bank behind it: its balance is the
 * sum of the entries made in it.
 */
export function withCashBalances(
  accounts: Account[],
  transactions: Transaction[],
): Account[] {
  if (!accounts.some((a) => a.type === 'cash')) return accounts;
  const sums = new Map<string, number>();
  for (const tx of transactions) {
    sums.set(tx.accountId, (sums.get(tx.accountId) ?? 0) + tx.amount);
  }
  return accounts.map((a) =>
    a.type === 'cash' ? { ...a, balance: round(sums.get(a.id) ?? 0) } : a,
  );
}

/** The user's name, else the bank found by the sync, else the connector's. */
export function connectionName(connection: Connection): string {
  return (
    connection.displayName?.trim() ||
    connection.institutionName ||
    connection.connectorName ||
    'Conexão'
  );
}

/**
 * Accounts and investments show their connection's current name, so a
 * rename shows everywhere at once. An investment keeps its own institution
 * when Pluggy named one other than the connection's.
 */
export function withConnectionNames<T extends Account | Investment>(
  rows: T[],
  connections: Connection[],
): T[] {
  if (!connections.length) return rows;
  const byId = new Map(connections.map((c) => [c.id, c]));
  return rows.map((row) => {
    const connection = row.itemId ? byId.get(row.itemId) : undefined;
    if (!connection) return row;
    const generic = [connection.connectorName, connection.institutionName];
    if (row.institution && !generic.includes(row.institution)) return row;
    return { ...row, institution: connectionName(connection) };
  });
}
