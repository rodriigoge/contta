// Contta ↔ Pluggy (MeuPluggy). The Pluggy client secret lives only in this
// function's secrets; the app calls it with the user's Supabase session and
// every write goes through that session, so RLS still applies.
//
// Body: { action: 'link', itemId } | { action: 'sync', itemId? } |
//       { action: 'unlink', itemId }
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  inferKind,
  institutionName,
  kindForCategory,
  pickCategory,
  signedAmount,
  type AccountType,
  type CategoryRef,
  type Kind,
  type PluggyTransaction,
  type Rule,
} from './mapping.ts';

const PLUGGY_API = 'https://api.pluggy.ai';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// On the first sync bring a year of history; later, re-read a window so
// pending rows that posted, changed or vanished are caught.
const FIRST_SYNC_DAYS = 365;
const RESYNC_OVERLAP_DAYS = 20;

type Json = Record<string, unknown>;

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });
  try {
    const db = userClient(req);
    const { data, error } = await db.auth.getUser();
    if (error || !data.user) throw new HttpError(401, 'Sessão inválida.');
    assertOwner(data.user.email);

    const body = (await req.json().catch(() => ({}))) as Json;
    const action = body.action;
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    if (itemId && !UUID.test(itemId)) {
      throw new HttpError(400, 'O ID da conexão não é válido.');
    }

    const pluggy = await PluggyClient.connect();

    if (action === 'link') {
      if (!itemId) throw new HttpError(400, 'Informe o ID da conexão.');
      const result = await syncItem(db, pluggy, itemId, true);
      return reply(200, { ok: true, ...result });
    }

    if (action === 'sync') {
      const { data: items, error: itemsError } = await db
        .from('contta_items')
        .select('id')
        .order('created_at');
      if (itemsError) throw itemsError;
      const ids = itemId ? [itemId] : (items ?? []).map((i) => i.id as string);
      let transactions = 0;
      const failures: string[] = [];
      for (const id of ids) {
        try {
          transactions += (await syncItem(db, pluggy, id, false)).transactions;
        } catch (err) {
          failures.push(id);
          await db
            .from('contta_items')
            .update({ last_sync_error: messageOf(err) })
            .eq('id', id);
        }
      }
      return reply(200, { ok: failures.length === 0, transactions, failures });
    }

    if (action === 'unlink') {
      if (!itemId) throw new HttpError(400, 'Informe o ID da conexão.');
      const { error: deleteError } = await db
        .from('contta_items')
        .delete()
        .eq('id', itemId);
      if (deleteError) throw deleteError;
      return reply(200, { ok: true });
    }

    throw new HttpError(400, 'Ação desconhecida.');
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    console.error(err);
    return reply(status, { error: messageOf(err) });
  }
});

function userClient(req: Request): SupabaseClient {
  const authorization = req.headers.get('Authorization');
  if (!authorization) throw new HttpError(401, 'Sessão ausente.');
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    },
  );
}

// The Supabase project is shared with Ritmo, so anyone with a Ritmo account
// has a session here. OWNER_EMAIL keeps the Pluggy data to its owner.
function assertOwner(email: string | undefined) {
  const owner = Deno.env.get('OWNER_EMAIL')?.trim().toLowerCase();
  if (!owner) {
    throw new HttpError(500, 'Defina o secret OWNER_EMAIL na função.');
  }
  if (email?.toLowerCase() !== owner) {
    throw new HttpError(403, 'Esta conta não pode acessar o Contta.');
  }
}

class PluggyClient {
  private constructor(private readonly apiKey: string) {}

  static async connect(): Promise<PluggyClient> {
    const clientId = Deno.env.get('PLUGGY_CLIENT_ID');
    const clientSecret = Deno.env.get('PLUGGY_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      throw new HttpError(
        500,
        'Defina PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET nos secrets da função.',
      );
    }
    const res = await fetch(`${PLUGGY_API}/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, clientSecret }),
    });
    if (!res.ok) {
      throw new HttpError(
        502,
        'A Pluggy recusou as credenciais. Confira o client ID e o secret.',
      );
    }
    const { apiKey } = (await res.json()) as { apiKey: string };
    return new PluggyClient(apiKey);
  }

  async get<T>(path: string): Promise<T> {
    const res = await fetch(`${PLUGGY_API}${path}`, {
      headers: { 'X-API-KEY': this.apiKey, Accept: 'application/json' },
    });
    if (res.status === 404) {
      throw new HttpError(404, 'A Pluggy não encontrou essa conexão.');
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new HttpError(
        502,
        `A Pluggy respondeu ${res.status} em ${path.split('?')[0]}. ${detail.slice(0, 200)}`,
      );
    }
    return (await res.json()) as T;
  }

  /** Page-numbered lists (accounts, bills, investments). */
  async list<T>(path: string): Promise<T[]> {
    const results: T[] = [];
    const joiner = path.includes('?') ? '&' : '?';
    for (let page = 1; page <= 50; page++) {
      const data = await this.get<{ results: T[]; totalPages?: number }>(
        `${path}${joiner}pageSize=500&page=${page}`,
      );
      results.push(...data.results);
      if (!data.totalPages || page >= data.totalPages) break;
    }
    return results;
  }

  /** Cursor lists (v2 transactions): follow `next` until it is null. */
  async cursor<T>(path: string): Promise<T[]> {
    const base = path.split('?')[0];
    const results: T[] = [];
    let next: string | null = path;
    for (let guard = 0; next && guard < 200; guard++) {
      const data: { results: T[]; next: string | null } = await this.get(next);
      results.push(...data.results);
      next = data.next ? `${base}${data.next}` : null;
    }
    return results;
  }
}

type PluggyItem = {
  id: string;
  status?: string;
  lastUpdatedAt?: string | null;
  connector?: { name?: string; imageUrl?: string; primaryColor?: string };
};

type PluggyAccount = {
  id: string;
  type: 'BANK' | 'CREDIT';
  subtype?: string;
  name: string;
  marketingName?: string | null;
  number?: string | null;
  balance: number;
  currencyCode?: string;
  creditData?: {
    creditLimit?: number | null;
    availableCreditLimit?: number | null;
    balanceCloseDate?: string | null;
    balanceDueDate?: string | null;
  } | null;
};

type PluggyBill = {
  id: string;
  dueDate: string;
  billClosingDate?: string | null;
  totalAmount: number;
  minimumPaymentAmount?: number | null;
};

type PluggyInvestment = {
  id: string;
  name: string;
  type?: string;
  subtype?: string;
  balance?: number | null;
  amount?: number | null;
  issuer?: string | null;
  institution?: { name?: string } | null;
};

async function syncItem(
  db: SupabaseClient,
  pluggy: PluggyClient,
  itemId: string,
  linking: boolean,
): Promise<{ transactions: number; accounts: number }> {
  const item = await pluggy.get<PluggyItem>(`/items/${itemId}`);
  const { data: existing } = await db
    .from('contta_items')
    .select('last_synced_at')
    .eq('id', itemId)
    .maybeSingle();
  if (!existing && !linking) {
    throw new HttpError(404, 'Conexão não cadastrada no Contta.');
  }

  const accounts = await pluggy.list<PluggyAccount>(
    `/accounts?itemId=${itemId}`,
  );
  const institution = institutionName(item.connector?.name, accounts);

  await must(
    db.from('contta_items').upsert({
      id: itemId,
      connector_name: item.connector?.name ?? null,
      institution_name: institution,
      connector_image_url: item.connector?.imageUrl ?? null,
      connector_color: item.connector?.primaryColor
        ? `#${item.connector.primaryColor.replace('#', '')}`
        : null,
      status: item.status ?? null,
      pluggy_updated_at: item.lastUpdatedAt ?? null,
    }),
  );

  const lastSynced = existing?.last_synced_at as string | null | undefined;
  const from = new Date(
    lastSynced
      ? Date.parse(lastSynced) - RESYNC_OVERLAP_DAYS * 86_400_000
      : Date.now() - FIRST_SYNC_DAYS * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);

  const [rules, categories] = await Promise.all([
    loadRules(db),
    loadCategories(db),
  ]);
  await must(
    db.from('contta_accounts').upsert(
      accounts.map((a) => ({
        id: a.id,
        item_id: itemId,
        type: a.type === 'CREDIT' ? 'credit' : 'bank',
        subtype: a.subtype ?? null,
        name: a.marketingName || a.name,
        institution,
        number: a.number ?? null,
        balance: a.balance ?? 0,
        currency: a.currencyCode ?? 'BRL',
        credit_limit: a.creditData?.creditLimit ?? null,
        available_credit_limit: a.creditData?.availableCreditLimit ?? null,
        bill_close_date: day(a.creditData?.balanceCloseDate),
        bill_due_date: day(a.creditData?.balanceDueDate),
        updated_at: new Date().toISOString(),
      })),
    ),
  );

  let transactions = 0;
  for (const account of accounts) {
    const accountType: AccountType =
      account.type === 'CREDIT' ? 'credit' : 'bank';
    const txs = await pluggy.cursor<PluggyTransaction>(
      `/v2/transactions?accountId=${account.id}&dateFrom=${from}`,
    );
    transactions += await saveTransactions(
      db,
      account.id,
      accountType,
      txs,
      rules,
      categories,
    );
    await removeVanished(
      db,
      account.id,
      from,
      txs.map((t) => t.id),
    );

    if (accountType === 'credit') {
      await optional(async () => {
        const bills = await pluggy.list<PluggyBill>(
          `/bills?accountId=${account.id}`,
        );
        if (!bills.length) return;
        await must(
          db.from('contta_bills').upsert(
            bills.map((b) => ({
              id: b.id,
              account_id: account.id,
              due_date: day(b.dueDate)!,
              close_date: day(b.billClosingDate),
              total_amount: b.totalAmount,
              minimum_payment: b.minimumPaymentAmount ?? null,
              updated_at: new Date().toISOString(),
            })),
          ),
        );
      });
    }
  }

  await optional(async () => {
    const investments = await pluggy.list<PluggyInvestment>(
      `/investments?itemId=${itemId}`,
    );
    const ids = investments.map((i) => i.id);
    if (ids.length) {
      await must(
        db.from('contta_investments').upsert(
          investments.map((i) => ({
            id: i.id,
            item_id: itemId,
            name: i.name,
            type: i.type ?? null,
            subtype: i.subtype ?? null,
            balance: i.balance ?? i.amount ?? 0,
            issuer: i.issuer ?? null,
            institution: i.institution?.name ?? institution,
            updated_at: new Date().toISOString(),
          })),
        ),
      );
    }
    // Positions that are gone (sold or redeemed) leave the list.
    let stale = db.from('contta_investments').delete().eq('item_id', itemId);
    if (ids.length)
      stale = stale.not('id', 'in', `(${ids.map(quote).join(',')})`);
    await must(stale);
  });

  await must(
    db
      .from('contta_items')
      .update({
        last_synced_at: new Date().toISOString(),
        last_sync_error: null,
      })
      .eq('id', itemId),
  );
  return { transactions, accounts: accounts.length };
}

async function saveTransactions(
  db: SupabaseClient,
  accountId: string,
  accountType: AccountType,
  txs: PluggyTransaction[],
  rules: Rule[],
  categories: CategoryRef[],
): Promise<number> {
  for (let start = 0; start < txs.length; start += 100) {
    const chunk = txs.slice(start, start + 100);
    const { data: current, error } = await db
      .from('contta_transactions')
      .select('id, category_id, kind, category_locked')
      .in(
        'id',
        chunk.map((t) => t.id),
      );
    if (error) throw error;
    const locked = new Map(
      (current ?? [])
        .filter((row) => row.category_locked)
        .map((row) => [row.id as string, row]),
    );

    const rows = chunk.map((tx) => {
      const amount = signedAmount(tx, accountType);
      const kept = locked.get(tx.id);
      let categoryId: string | null;
      let kind: Kind;
      if (kept) {
        categoryId = kept.category_id as string | null;
        kind = kept.kind as Kind;
      } else {
        const inferred = inferKind(tx, accountType, amount);
        categoryId = pickCategory(tx, inferred, rules, categories);
        kind = kindForCategory(categoryId, inferred, categories);
      }
      return {
        id: tx.id,
        account_id: accountId,
        source: 'pluggy',
        date: day(tx.date)!,
        description: (
          tx.description ||
          tx.descriptionRaw ||
          'Sem descrição'
        ).slice(0, 200),
        amount,
        kind,
        category_id: categoryId,
        category_locked: Boolean(kept),
        pluggy_category: tx.category ?? null,
        installment_number: tx.creditCardMetadata?.installmentNumber ?? null,
        total_installments: tx.creditCardMetadata?.totalInstallments ?? null,
        bill_id: tx.creditCardMetadata?.billId ?? null,
        status: tx.status ?? null,
        updated_at: new Date().toISOString(),
      };
    });
    await must(db.from('contta_transactions').upsert(rows));
  }
  return txs.length;
}

/** Rows Pluggy no longer returns inside the re-read window were deleted there. */
async function removeVanished(
  db: SupabaseClient,
  accountId: string,
  from: string,
  ids: string[],
) {
  const { data, error } = await db
    .from('contta_transactions')
    .select('id')
    .eq('account_id', accountId)
    .eq('source', 'pluggy')
    .gte('date', from);
  if (error) throw error;
  const keep = new Set(ids);
  const gone = (data ?? [])
    .map((r) => r.id as string)
    .filter((id) => !keep.has(id));
  // Small batches keep the request URL short.
  for (let start = 0; start < gone.length; start += 100) {
    await must(
      db
        .from('contta_transactions')
        .delete()
        .in('id', gone.slice(start, start + 100)),
    );
  }
}

async function loadRules(db: SupabaseClient): Promise<Rule[]> {
  const { data, error } = await db
    .from('contta_rules')
    .select('pattern, category_id');
  if (error) throw error;
  return (data ?? []).map((r) => ({
    pattern: r.pattern as string,
    categoryId: r.category_id as string,
  }));
}

async function loadCategories(db: SupabaseClient): Promise<CategoryRef[]> {
  await must(db.rpc('contta_ensure_defaults'));
  const { data, error } = await db
    .from('contta_categories')
    .select('id, name, kind');
  if (error) throw error;
  return (data ?? []) as CategoryRef[];
}

/** Bills and investments are not offered by every connector: skip quietly. */
async function optional(run: () => Promise<void>) {
  try {
    await run();
  } catch (err) {
    console.warn('optional step skipped', messageOf(err));
  }
}

async function must(query: PromiseLike<{ error: unknown }>) {
  const { error } = await query;
  if (error) throw error;
}

function day(value: string | null | undefined): string | null {
  return value ? value.slice(0, 10) : null;
}

function quote(id: string): string {
  return `"${id.replace(/"/g, '')}"`;
}

function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'Erro inesperado.';
}

function reply(status: number, body: Json): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
