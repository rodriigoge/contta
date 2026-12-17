import Storage from 'expo-sqlite/kv-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { addMonths, currentMonth, monthStart } from '../../shared/dates';
import * as repo from './repository';
import { withCashBalances, withConnectionNames } from './summary';
import {
  EMPTY_DATA,
  type Category,
  type FinanceData,
  type Transaction,
} from './types';

// Keeps the user's data in memory and in a local cache, so the app opens
// with the last known numbers and then refreshes from Supabase. Pluggy
// itself is asked for new data on open (at most hourly) and on pull to
// refresh; MeuPluggy refreshes the bank data once a day anyway.

const HISTORY_MONTHS = 13;
const AUTO_SYNC_AFTER_MS = 60 * 60 * 1000;

type Status = 'loading' | 'ready';

export type FinanceState = FinanceData & {
  status: Status;
  syncing: boolean;
  /** Last load or sync problem, in Portuguese. */
  error: string | null;
  categoryById: Map<string, Category>;
  /** Pulls new data from the banks, then reloads. */
  sync: () => Promise<void>;
  reload: () => Promise<void>;
  linkItem: (itemId: string) => Promise<void>;
  unlinkItem: (itemId: string) => Promise<void>;
  addEntry: (entry: repo.ManualEntry) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  setCategory: (
    tx: Transaction,
    category: Category,
    rulePattern?: string,
  ) => Promise<number>;
  setBudget: (categoryId: string, limit: number | null) => Promise<void>;
  /** A name of null goes back to the bank's name. */
  renameConnection: (itemId: string, name: string | null) => Promise<void>;
};

const FinanceContext = createContext<FinanceState | null>(null);

const cacheKey = (userId: string) => `contta.cache.${userId}`;

function readCache(userId: string): FinanceData | null {
  try {
    const raw = Storage.getItemSync(cacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FinanceData>;
    return { ...EMPTY_DATA, ...parsed };
  } catch {
    return null;
  }
}

function writeCache(userId: string, data: FinanceData) {
  void Storage.setItem(cacheKey(userId), JSON.stringify(data)).catch(() => {});
}

export function clearFinanceCache(userId: string) {
  void Storage.removeItem(cacheKey(userId)).catch(() => {});
}

const messageOf = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : 'Algo deu errado. Tente de novo.';

function needsSync(data: FinanceData): boolean {
  if (data.connections.length === 0) return false;
  const oldest = Math.min(
    ...data.connections.map((c) =>
      c.lastSyncedAt ? Date.parse(c.lastSyncedAt) : 0,
    ),
  );
  return Date.now() - oldest > AUTO_SYNC_AFTER_MS;
}

export function FinanceProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const cached = useMemo(() => readCache(userId), [userId]);
  const [data, setData] = useState<FinanceData>(cached ?? EMPTY_DATA);
  const [status, setStatus] = useState<Status>(cached ? 'ready' : 'loading');
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const syncingRef = useRef(false);
  const dataRef = useRef(data);

  const commit = useCallback(
    (next: FinanceData) => {
      dataRef.current = next;
      setData(next);
      writeCache(userId, next);
    },
    [userId],
  );

  const reload = useCallback(async () => {
    const since = monthStart(addMonths(currentMonth(), -(HISTORY_MONTHS - 1)));
    try {
      commit(await repo.loadFinance(since));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setStatus('ready');
    }
  }, [commit]);

  const sync = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      if (dataRef.current.connections.length > 0)
        await repo.callPluggy({ action: 'sync' });
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      // Reload even after a failed sync: other items may have updated.
      await reload();
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [reload]);

  // First load: defaults, data, then a sync when it is due.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await repo.ensureDefaults();
      } catch (e) {
        if (active) setError(messageOf(e));
      }
      await reload();
      if (active && needsSync(dataRef.current)) await sync();
    })();
    return () => {
      active = false;
    };
  }, [reload, sync]);

  // Coming back to the app after a while also syncs.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && needsSync(dataRef.current)) void sync();
    });
    return () => subscription.remove();
  }, [sync]);

  const linkItem = useCallback(
    async (itemId: string) => {
      await repo.callPluggy({ action: 'link', itemId: itemId.trim() });
      await reload();
    },
    [reload],
  );

  const unlinkItem = useCallback(
    async (itemId: string) => {
      await repo.callPluggy({ action: 'unlink', itemId });
      await reload();
    },
    [reload],
  );

  const addEntry = useCallback(
    async (entry: repo.ManualEntry) => {
      const created = await repo.addManualEntry(entry);
      const current = dataRef.current;
      commit({ ...current, transactions: [created, ...current.transactions] });
    },
    [commit],
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      await repo.deleteManualEntry(id);
      const current = dataRef.current;
      commit({
        ...current,
        transactions: current.transactions.filter((tx) => tx.id !== id),
      });
    },
    [commit],
  );

  const setCategory = useCallback(
    async (tx: Transaction, category: Category, rulePattern?: string) => {
      const changed = await repo.setTransactionCategory(
        tx.id,
        category,
        rulePattern,
      );
      if (rulePattern) {
        await reload();
      } else {
        const current = dataRef.current;
        commit({
          ...current,
          transactions: current.transactions.map((row) =>
            row.id === tx.id
              ? {
                  ...row,
                  categoryId: category.id,
                  kind: category.kind,
                  categoryLocked: true,
                }
              : row,
          ),
        });
      }
      return changed;
    },
    [commit, reload],
  );

  const setBudget = useCallback(
    async (categoryId: string, limit: number | null) => {
      await repo.setBudget(categoryId, limit);
      const current = dataRef.current;
      const others = current.budgets.filter((b) => b.categoryId !== categoryId);
      commit({
        ...current,
        budgets:
          limit === null
            ? others
            : [...others, { categoryId, monthlyLimit: limit }],
      });
    },
    [commit],
  );

  const renameConnection = useCallback(
    async (itemId: string, name: string | null) => {
      const trimmed = name?.trim() || null;
      await repo.renameConnection(itemId, trimmed);
      const current = dataRef.current;
      commit({
        ...current,
        connections: current.connections.map((c) =>
          c.id === itemId ? { ...c, displayName: trimmed } : c,
        ),
      });
    },
    [commit],
  );

  const value = useMemo<FinanceState>(
    () => ({
      ...data,
      accounts: withConnectionNames(
        withCashBalances(data.accounts, data.transactions),
        data.connections,
      ),
      investments: withConnectionNames(data.investments, data.connections),
      status,
      syncing,
      error,
      categoryById: new Map(data.categories.map((c) => [c.id, c])),
      sync,
      reload,
      linkItem,
      unlinkItem,
      addEntry,
      deleteEntry,
      setCategory,
      setBudget,
      renameConnection,
    }),
    [
      data,
      status,
      syncing,
      error,
      sync,
      reload,
      linkItem,
      unlinkItem,
      addEntry,
      deleteEntry,
      setCategory,
      setBudget,
      renameConnection,
    ],
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance(): FinanceState {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('useFinance must be used inside FinanceProvider');
  return value;
}
