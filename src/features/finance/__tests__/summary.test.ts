import {
  balanceChange,
  budgetLines,
  budgetTotals,
  cashBalance,
  connectionName,
  futureInstallments,
  groupByDay,
  monthTotals,
  openCycle,
  patrimonyHistory,
  purchaseKey,
  suggestPattern,
  topWithRest,
  totalsByCategory,
  withCashBalances,
  withConnectionNames,
} from '../summary';
import type { Account, Category, Connection, Transaction } from '../types';

const cat = (id: string, kind: Category['kind'] = 'expense'): Category => ({
  id,
  name: id,
  color: '#000000',
  icon: 'tag',
  kind,
  position: 0,
});
const categories = [
  cat('food'),
  cat('home'),
  cat('fun'),
  cat('salary', 'income'),
  cat('move', 'transfer'),
];

let seq = 0;
const tx = (
  partial: Partial<Transaction> & Pick<Transaction, 'date' | 'amount'>,
): Transaction => ({
  id: `t${++seq}`,
  accountId: 'bank',
  source: 'pluggy',
  description: 'x',
  kind: partial.amount >= 0 ? 'income' : 'expense',
  categoryId: null,
  categoryLocked: false,
  installmentNumber: null,
  totalInstallments: null,
  billId: null,
  status: null,
  ...partial,
});

const account = (
  partial: Partial<Account> & Pick<Account, 'id' | 'type'>,
): Account => ({
  itemId: null,
  subtype: null,
  name: partial.id,
  institution: null,
  number: null,
  balance: 0,
  creditLimit: null,
  availableCreditLimit: null,
  billCloseDate: null,
  billDueDate: null,
  ...partial,
});

const december: Transaction[] = [
  tx({ date: '2026-12-01', amount: 8900, categoryId: 'salary' }),
  tx({ date: '2026-12-02', amount: -1000, categoryId: 'home' }),
  tx({ date: '2026-12-03', amount: -300, categoryId: 'food' }),
  tx({ date: '2026-12-03', amount: -100, categoryId: 'food' }),
  // A refund lowers food spending.
  tx({ date: '2026-12-04', amount: 50, kind: 'expense', categoryId: 'food' }),
  tx({
    date: '2026-12-05',
    amount: -2000,
    kind: 'transfer',
    categoryId: 'move',
  }),
  tx({ date: '2026-12-05', amount: -40 }),
  tx({ date: '2026-11-20', amount: -999, categoryId: 'food' }),
];

describe('monthTotals', () => {
  it('sums income and spending, leaving transfers and other months out', () => {
    expect(monthTotals(december, '2026-12')).toEqual({
      income: 8900,
      expense: 1390,
      net: 7510,
    });
  });
});

describe('totalsByCategory', () => {
  it('ranks categories with shares and an uncategorized bucket', () => {
    const rows = totalsByCategory(december, categories, ['2026-12']);
    expect(rows.map((r) => [r.category.id, r.total])).toEqual([
      ['home', 1000],
      ['food', 350],
      ['none', 40],
    ]);
    expect(rows.reduce((acc, r) => acc + r.share, 0)).toBeCloseTo(1);
  });

  it('can sum income instead', () => {
    const rows = totalsByCategory(december, categories, ['2026-12'], 'income');
    expect(rows).toHaveLength(1);
    expect(rows[0].total).toBe(8900);
  });

  it('folds the tail into one row', () => {
    const rows = totalsByCategory(december, categories, ['2026-12']);
    const top = topWithRest(rows, 1);
    expect(top.map((r) => r.category.id)).toEqual(['home', 'rest']);
    expect(top[1].total).toBe(390);
    // Not worth folding a single leftover row.
    expect(topWithRest(rows, 2)).toBe(rows);
  });
});

describe('groupByDay', () => {
  it('groups newest first with a day total that ignores transfers', () => {
    const days = groupByDay(
      december.filter((t) => t.date.startsWith('2026-12')),
    );
    expect(days.map((d) => d.date)).toEqual([
      '2026-12-05',
      '2026-12-04',
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ]);
    expect(days[0].total).toBe(-40);
    expect(days[0].items).toHaveLength(2);
    expect(days[2].total).toBe(-400);
  });
});

describe('budgets', () => {
  const budgets = [
    { categoryId: 'food', monthlyLimit: 400 },
    { categoryId: 'home', monthlyLimit: 900 },
    { categoryId: 'fun', monthlyLimit: 200 },
    { categoryId: 'gone', monthlyLimit: 100 },
  ];

  it('flags categories over the limit or spending ahead of the month', () => {
    const lines = budgetLines(
      budgets,
      categories,
      december,
      '2026-12',
      '2026-12-06',
    );
    expect(lines.map((l) => [l.category.id, l.status])).toEqual([
      ['home', 'over'],
      ['food', 'ahead'],
      ['fun', 'ok'],
    ]);
    expect(lines[1].remaining).toBe(50);
  });

  it('adds up limits and spending', () => {
    const lines = budgetLines(
      budgets,
      categories,
      december,
      '2026-12',
      '2026-12-06',
    );
    expect(budgetTotals(lines)).toEqual({
      limit: 1500,
      spent: 1350,
      available: 150,
      ratio: 0.9,
    });
  });
});

describe('balances and net worth', () => {
  const accounts = [
    account({ id: 'bank', type: 'bank', balance: 5000 }),
    account({ id: 'cash', type: 'cash', balance: 0 }),
    account({ id: 'card', type: 'credit', balance: 2300 }),
  ];
  const moves = [
    tx({ date: '2026-12-02', amount: -1000 }),
    tx({ date: '2026-12-03', amount: 3000 }),
    tx({ date: '2026-11-10', amount: -500 }),
    tx({ date: '2026-12-03', amount: -80, accountId: 'card' }),
    tx({
      date: '2026-12-04',
      amount: -30,
      accountId: 'cash',
      source: 'manual',
    }),
    tx({
      date: '2026-11-04',
      amount: 200,
      accountId: 'cash',
      source: 'manual',
    }),
  ];

  it('derives the cash account balance from its entries', () => {
    const withCash = withCashBalances(accounts, moves);
    expect(withCash.find((a) => a.id === 'cash')?.balance).toBe(170);
    expect(cashBalance(withCash)).toBe(5170);
  });

  it('measures how money accounts moved in a month', () => {
    expect(balanceChange(moves, accounts, '2026-12')).toBe(1970);
  });

  it('walks the total back month by month', () => {
    const history = patrimonyHistory(10000, moves, accounts, [
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(history).toEqual([
      { month: '2026-10', total: 10000 - (1970 - 300) },
      { month: '2026-11', total: 10000 - 1970 },
      { month: '2026-12', total: 10000 },
    ]);
  });
});

describe('cards', () => {
  it('projects the installments still to come', () => {
    const rows = [
      tx({
        date: '2026-11-10',
        amount: -100,
        accountId: 'card',
        description: 'Loja 2/4',
        installmentNumber: 2,
        totalInstallments: 4,
      }),
      tx({
        date: '2026-12-10',
        amount: -100,
        accountId: 'card',
        description: 'Loja 3/4',
        installmentNumber: 3,
        totalInstallments: 4,
      }),
      tx({
        date: '2026-12-01',
        amount: -50,
        accountId: 'card',
        description: 'Curso',
        installmentNumber: 1,
        totalInstallments: 3,
      }),
      tx({
        date: '2026-12-01',
        amount: -70,
        accountId: 'other',
        installmentNumber: 1,
        totalInstallments: 2,
      }),
    ];
    expect(futureInstallments(rows, 'card', '2026-12', 3)).toEqual([
      { month: '2027-01', total: 150 },
      { month: '2027-02', total: 50 },
      { month: '2027-03', total: 0 },
    ]);
  });

  it('strips installment markers from descriptions', () => {
    expect(purchaseKey('LOJA X PARC 03/10')).toBe('loja x');
    expect(purchaseKey('Loja X 3/10')).toBe('loja x');
    expect(purchaseKey('Loja X 3 de 10')).toBe('loja x');
  });

  it('takes the purchases since the last closing', () => {
    const card = account({
      id: 'card',
      type: 'credit',
      billCloseDate: '2026-12-08',
    });
    const rows = [
      tx({ date: '2026-11-08', amount: -1, accountId: 'card' }),
      tx({ date: '2026-11-09', amount: -2, accountId: 'card' }),
      tx({ date: '2026-12-05', amount: -3, accountId: 'card' }),
      tx({ date: '2026-12-05', amount: -4, accountId: 'bank' }),
    ];
    expect(openCycle(rows, card, '2026-12-06').map((t) => t.amount)).toEqual([
      -2, -3,
    ]);
  });
});

describe('suggestPattern', () => {
  it('keeps the first words without codes', () => {
    expect(suggestPattern('UBER *TRIP 12345')).toBe('uber trip');
    expect(suggestPattern('Padaria Pão Quente Ltda')).toBe('padaria pão');
  });
});

describe('connection names', () => {
  const connection = (partial: Partial<Connection> = {}): Connection => ({
    id: 'item',
    connectorName: 'MeuPluggy',
    institutionName: 'Caixa',
    displayName: null,
    connectorColor: null,
    status: null,
    lastSyncedAt: null,
    lastSyncError: null,
    pluggyUpdatedAt: null,
    ...partial,
  });

  it('prefers the user name, then the bank, then the connector', () => {
    expect(connectionName(connection({ displayName: 'Caixa PF' }))).toBe(
      'Caixa PF',
    );
    expect(connectionName(connection())).toBe('Caixa');
    expect(connectionName(connection({ institutionName: null }))).toBe(
      'MeuPluggy',
    );
  });

  it('names the accounts after their connection', () => {
    const rows = withConnectionNames(
      [
        account({
          id: 'cc',
          type: 'bank',
          itemId: 'item',
          institution: 'MeuPluggy',
        }),
        account({ id: 'cash', type: 'cash', institution: null }),
      ],
      [connection({ displayName: 'Caixa PF' })],
    );
    expect(rows.map((r) => r.institution)).toEqual(['Caixa PF', null]);
  });
});
