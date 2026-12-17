export type Kind = 'expense' | 'income' | 'transfer';
export type AccountType = 'bank' | 'credit' | 'cash';

export type Category = {
  id: string;
  name: string;
  color: string;
  icon: string;
  kind: Kind;
  position: number;
};

export type Account = {
  id: string;
  itemId: string | null;
  type: AccountType;
  subtype: string | null;
  name: string;
  institution: string | null;
  number: string | null;
  balance: number;
  creditLimit: number | null;
  availableCreditLimit: number | null;
  billCloseDate: string | null;
  billDueDate: string | null;
};

export type Transaction = {
  id: string;
  accountId: string;
  source: 'pluggy' | 'manual';
  date: string;
  description: string;
  amount: number;
  kind: Kind;
  categoryId: string | null;
  categoryLocked: boolean;
  installmentNumber: number | null;
  totalInstallments: number | null;
  billId: string | null;
  status: string | null;
};

export type Bill = {
  id: string;
  accountId: string;
  dueDate: string;
  closeDate: string | null;
  totalAmount: number;
  minimumPayment: number | null;
};

export type Investment = {
  id: string;
  itemId: string;
  name: string;
  type: string | null;
  balance: number;
  institution: string | null;
};

export type Budget = { categoryId: string; monthlyLimit: number };

export type Connection = {
  id: string;
  connectorName: string | null;
  /** The bank behind the connector, found by the sync. */
  institutionName: string | null;
  /** The user's own name for the connection. */
  displayName: string | null;
  connectorColor: string | null;
  status: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  pluggyUpdatedAt: string | null;
};

export type FinanceData = {
  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  bills: Bill[];
  investments: Investment[];
  budgets: Budget[];
  connections: Connection[];
};

export const EMPTY_DATA: FinanceData = {
  categories: [],
  accounts: [],
  transactions: [],
  bills: [],
  investments: [],
  budgets: [],
  connections: [],
};

/** Shown for rows with no category. */
export const UNCATEGORIZED: Category = {
  id: 'none',
  name: 'Sem categoria',
  color: '#E4E1DA',
  icon: 'question',
  kind: 'expense',
  position: 999,
};
