import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Card,
  Chip,
  EmptyState,
  IconButton,
  Screen,
  ScreenHeader,
  TextField,
} from '../../../src/design-system/components';
import { useColors } from '../../../src/design-system/theme';
import { space, type } from '../../../src/design-system/tokens';
import {
  MonthStepper,
  StatTile,
  TransactionRow,
} from '../../../src/features/finance/components';
import { useFinance } from '../../../src/features/finance/FinanceProvider';
import {
  groupByDay,
  inMonth,
  monthTotals,
} from '../../../src/features/finance/summary';
import { UNCATEGORIZED } from '../../../src/features/finance/types';
import {
  currentMonth,
  dayHeading,
  monthShort,
} from '../../../src/shared/dates';
import { usePrivacy } from '../../../src/design-system/privacy';

const ALL = 'all';

export default function Statement() {
  const { money: formatMoney } = usePrivacy();
  const colors = useColors();
  const params = useLocalSearchParams<{ categoria?: string; mes?: string }>();
  const finance = useFinance();
  const [month, setMonth] = useState(params.mes ?? currentMonth());
  const [category, setCategory] = useState(params.categoria ?? ALL);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');

  // Coming from Análise with a category (or month) selected: adopt it once
  // per new link, during render (no effect needed).
  const linkKey = `${params.categoria ?? ''}|${params.mes ?? ''}`;
  const [seenLink, setSeenLink] = useState(linkKey);
  if (linkKey !== seenLink) {
    setSeenLink(linkKey);
    if (params.categoria) setCategory(params.categoria);
    if (params.mes) setMonth(params.mes);
  }

  const monthRows = useMemo(
    () => finance.transactions.filter((tx) => inMonth(tx, month)),
    [finance.transactions, month],
  );

  const chips = useMemo(() => {
    const present = new Set(
      monthRows.map((tx) => tx.categoryId ?? UNCATEGORIZED.id),
    );
    const list = finance.categories.filter((c) => present.has(c.id));
    if (present.has(UNCATEGORIZED.id)) list.push(UNCATEGORIZED);
    return list;
  }, [monthRows, finance.categories]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return monthRows.filter(
      (tx) =>
        (category === ALL ||
          (tx.categoryId ?? UNCATEGORIZED.id) === category) &&
        (!needle || tx.description.toLowerCase().includes(needle)),
    );
  }, [monthRows, category, query]);

  const totals = monthTotals(rows, month);
  const days = useMemo(() => groupByDay(rows), [rows]);

  return (
    <Screen refreshing={finance.syncing} onRefresh={() => void finance.sync()}>
      <ScreenHeader
        title="Extrato"
        right={
          <IconButton
            icon={searching ? 'close' : 'search'}
            label={searching ? 'Fechar busca' : 'Buscar'}
            onPress={() => {
              setSearching((v) => !v);
              setQuery('');
            }}
          />
        }
      />
      {searching ? (
        <TextField
          label="Buscar pela descrição"
          value={query}
          onChangeText={setQuery}
          autoFocus
          placeholder="Ex.: mercado, uber"
        />
      ) : null}
      <MonthStepper month={month} onChange={setMonth} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -space.xl }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl }}
      >
        <Chip
          label="Todas"
          selected={category === ALL}
          onPress={() => setCategory(ALL)}
        />
        {chips.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            selected={category === c.id}
            onPress={() => setCategory(c.id)}
          />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <StatTile
          label={`Entradas em ${monthShort(month)}.`}
          value={totals.income}
          background={colors.mint}
          ink={colors.onMint}
          icon="arrowDownLeft"
        />
        <StatTile
          label={`Saídas em ${monthShort(month)}.`}
          value={totals.expense}
          background={colors.lavender}
          ink={colors.onLavender}
          icon="arrowUpRight"
        />
      </View>
      {days.length === 0 ? (
        <EmptyState
          title={finance.status === 'loading' ? 'Carregando…' : 'Nada por aqui'}
          message={
            query || category !== ALL
              ? 'Nenhuma transação com esse filtro neste mês.'
              : 'Nenhuma transação neste mês.'
          }
        />
      ) : (
        days.map((day) => (
          <View key={day.date} style={{ gap: space.sm }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingHorizontal: space.xs,
              }}
            >
              <Text style={[type.smallStrong, { color: colors.inkSecondary }]}>
                {dayHeading(day.date)}
              </Text>
              <Text style={[type.smallStrong, { color: colors.inkSecondary }]}>
                {formatMoney(day.total, true)}
              </Text>
            </View>
            <Card style={{ paddingVertical: space.xs }}>
              {day.items.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} />
              ))}
            </Card>
          </View>
        ))
      )}
    </Screen>
  );
}
