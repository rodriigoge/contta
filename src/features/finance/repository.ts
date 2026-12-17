import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../../shared/supabase/client';
import type {
  AccountRow,
  BillRow,
  CategoryRow,
  InvestmentRow,
  ItemRow,
  TransactionRow,
} from '../../shared/supabase/database.types';
import type {
  Account,
  AccountType,
  Bill,
  Category,
  Connection,
  FinanceData,
  Investment,
  Kind,
  Transaction,
} from './types';

// Every query runs with the signed-in user's token, so row level security
// limits it to the user's own rows.

const PAGE = 1000;

export class FinanceError extends Error {}

const NETWORK_MESSAGE = 'Sem conexão. Verifique a internet e tente de novo.';

function fail(error: unknown, fallback: string): never {
  if (error instanceof FinanceError) throw error;
  if (error instanceof TypeError) throw new FinanceError(NETWORK_MESSAGE);
  throw new FinanceError(fallback);
}

const asKind = (value: string): Kind =>
  value === 'income' || value === 'transfer' ? value : 'expense';

const asAccountType = (value: string): AccountType =>
  value === 'credit' || value === 'cash' ? value : 'bank';

export const toCategory = (row: CategoryRow): Category => ({
  id: row.id,
  name: row.name,
  color: row.color,
  icon: row.icon,
  kind: asKind(row.kind),
  position: row.position,
});

export const toAccount = (row: AccountRow): Account => ({
  id: row.id,
  itemId: row.item_id,
  type: asAccountType(row.type),
  subtype: row.subtype,
  name: row.name,
  institution: row.institution,
  number: row.number,
  balance: Number(row.balance),
  creditLimit: row.credit_limit === null ? null : Number(row.credit_limit),
  availableCreditLimit:
    row.available_credit_limit === null
      ? null
      : Number(row.available_credit_limit),
  billCloseDate: row.bill_close_date,
  billDueDate: row.bill_due_date,
});

export const toTransaction = (row: TransactionRow): Transaction => ({
  id: row.id,
  accountId: row.account_id,
  source: row.source === 'manual' ? 'manual' : 'pluggy',
  date: row.date,
  description: row.description,
  amount: Number(row.amount),
  kind: asKind(row.kind),
  categoryId: row.category_id,
  categoryLocked: row.category_locked,
  installmentNumber: row.installment_number,
  totalInstallments: row.total_installments,
  billId: row.bill_id,
  status: row.status,
});

const toBill = (row: BillRow): Bill => ({
  id: row.id,
  accountId: row.account_id,
  dueDate: row.due_date,
  closeDate: row.close_date,
  totalAmount: Number(row.total_amount),
  minimumPayment:
    row.minimum_payment === null ? null : Number(row.minimum_payment),
});

const toInvestment = (row: InvestmentRow): Investment => ({
  id: row.id,
  itemId: row.item_id,
  name: row.name,
  type: row.type,
  balance: Number(row.balance),
  institution: row.institution,
});

const toConnection = (row: ItemRow): Connection => ({
  id: row.id,
  connectorName: row.connector_name,
  institutionName: row.institution_name,
  displayName: row.display_name,
  connectorColor: row.connector_color,
  status: row.status,
  lastSyncedAt: row.last_synced_at,
  lastSyncError: row.last_sync_error,
  pluggyUpdatedAt: row.pluggy_updated_at,
});

async function transactionsSince(since: string): Promise<TransactionRow[]> {
  const rows: TransactionRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('contta_transactions')
      .select('*')
      .gte('date', since)
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** Creates the default categories and the cash account on first use. */
export async function ensureDefaults(): Promise<void> {
  const { error } = await supabase.rpc('contta_ensure_defaults');
  if (error) fail(error, 'Não foi possível preparar seus dados.');
}

/** Everything the screens need, with transactions from `since` on. */
export async function loadFinance(since: string): Promise<FinanceData> {
  try {
    const [
      categories,
      accounts,
      transactions,
      bills,
      investments,
      budgets,
      items,
    ] = await Promise.all([
      supabase.from('contta_categories').select('*').order('position'),
      supabase.from('contta_accounts').select('*').order('name'),
      transactionsSince(since),
      supabase
        .from('contta_bills')
        .select('*')
        .order('due_date', { ascending: false }),
      supabase
        .from('contta_investments')
        .select('*')
        .order('balance', { ascending: false }),
      supabase.from('contta_budgets').select('*'),
      supabase.from('contta_items').select('*').order('created_at'),
    ]);
    for (const result of [
      categories,
      accounts,
      bills,
      investments,
      budgets,
      items,
    ]) {
      if (result.error) throw result.error;
    }
    return {
      categories: (categories.data ?? []).map(toCategory),
      accounts: (accounts.data ?? []).map(toAccount),
      transactions: transactions.map(toTransaction),
      bills: (bills.data ?? []).map(toBill),
      investments: (investments.data ?? []).map(toInvestment),
      budgets: (budgets.data ?? []).map((row) => ({
        categoryId: row.category_id,
        monthlyLimit: Number(row.monthly_limit),
      })),
      connections: (items.data ?? []).map(toConnection),
    };
  } catch (error) {
    fail(error, 'Não foi possível carregar seus dados.');
  }
}

type PluggyAction =
  | { action: 'sync'; itemId?: string }
  | { action: 'link'; itemId: string }
  | { action: 'unlink'; itemId: string };

/** Calls the contta-pluggy Edge Function, which holds the Pluggy secret. */
export async function callPluggy(body: PluggyAction): Promise<void> {
  const { error } = await supabase.functions.invoke('contta-pluggy', { body });
  if (!error) return;
  if (error instanceof FunctionsHttpError) {
    const payload: unknown = await error.context.json().catch(() => null);
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : null;
    throw new FinanceError(message ?? 'A sincronização falhou. Tente de novo.');
  }
  fail(error, 'A sincronização falhou. Tente de novo.');
}

export type ManualEntry = {
  accountId: string;
  date: string;
  description: string;
  /** Positive; the kind gives the sign. */
  value: number;
  kind: 'expense' | 'income';
  categoryId: string | null;
};

export async function addManualEntry(entry: ManualEntry): Promise<Transaction> {
  const { data, error } = await supabase
    .from('contta_transactions')
    .insert({
      account_id: entry.accountId,
      source: 'manual',
      date: entry.date,
      description: entry.description.trim().slice(0, 200),
      amount: entry.kind === 'expense' ? -entry.value : entry.value,
      kind: entry.kind,
      category_id: entry.categoryId,
      category_locked: true,
    })
    .select('*')
    .single();
  if (error) fail(error, 'Não foi possível salvar o lançamento.');
  return toTransaction(data);
}

export async function deleteManualEntry(id: string): Promise<void> {
  const { error } = await supabase
    .from('contta_transactions')
    .delete()
    .eq('id', id)
    .eq('source', 'manual');
  if (error) fail(error, 'Não foi possível excluir o lançamento.');
}

/**
 * Sets one transaction's category and locks it against the next sync.
 * With a pattern, also saves a rule and applies it to the other
 * unlocked transactions; returns how many of those changed.
 */
export async function setTransactionCategory(
  transactionId: string,
  category: Category,
  rulePattern?: string,
): Promise<number> {
  const { error } = await supabase
    .from('contta_transactions')
    .update({
      category_id: category.id,
      kind: category.kind,
      category_locked: true,
    })
    .eq('id', transactionId);
  if (error) fail(error, 'Não foi possível mudar a categoria.');
  if (!rulePattern) return 0;
  const { data, error: ruleError } = await supabase.rpc('contta_apply_rule', {
    p_pattern: rulePattern,
    p_category: category.id,
  });
  if (ruleError)
    fail(ruleError, 'A categoria mudou, mas a regra não foi salva.');
  return data ?? 0;
}

/** A name of null goes back to the bank's name. */
export async function renameConnection(
  itemId: string,
  name: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('contta_items')
    .update({ display_name: name })
    .eq('id', itemId);
  if (error) fail(error, 'Não foi possível renomear a conexão.');
}

/** A limit of null removes the budget. */
export async function setBudget(
  categoryId: string,
  limit: number | null,
): Promise<void> {
  const { error } =
    limit === null
      ? await supabase
          .from('contta_budgets')
          .delete()
          .eq('category_id', categoryId)
      : await supabase
          .from('contta_budgets')
          .upsert({ category_id: categoryId, monthly_limit: limit });
  if (error) fail(error, 'Não foi possível salvar o orçamento.');
}
