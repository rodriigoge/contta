import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { LineChart } from '../../../src/design-system/charts';
import {
  Card,
  HideValuesButton,
  Chip,
  Money,
  Screen,
  ScreenHeader,
} from '../../../src/design-system/components';
import { useColors } from '../../../src/design-system/theme';
import {
  pastelInk,
  radii,
  space,
  type,
} from '../../../src/design-system/tokens';
import { useFinance } from '../../../src/features/finance/FinanceProvider';
import {
  cashBalance,
  patrimonyHistory,
} from '../../../src/features/finance/summary';
import { addMonths, currentMonth, monthShort } from '../../../src/shared/dates';
import { formatPercent } from '../../../src/shared/money';
import { usePrivacy } from '../../../src/design-system/privacy';

const RANGES = [
  { key: '1M', months: 2 },
  { key: '6M', months: 6 },
  { key: '1A', months: 12 },
  { key: 'Tudo', months: 13 },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];

const ACCOUNT_LABEL: Record<string, string> = {
  CHECKING_ACCOUNT: 'Conta corrente',
  SAVINGS_ACCOUNT: 'Poupança',
};

const initials = (name: string) =>
  name
    .replace(/[^\p{L}\s]/gu, '')
    .trim()
    .slice(0, 2)
    .replace(/^./, (c) => c.toUpperCase());

export default function NetWorth() {
  const { money: formatMoney } = usePrivacy();
  const colors = useColors();
  const finance = useFinance();
  const [rangeKey, setRangeKey] = useState<RangeKey>('6M');
  const range = RANGES.find((r) => r.key === rangeKey) ?? RANGES[1];

  const money = useMemo(
    () => finance.accounts.filter((a) => a.type !== 'credit'),
    [finance.accounts],
  );
  const invested = finance.investments.reduce((acc, i) => acc + i.balance, 0);
  const total = cashBalance(finance.accounts) + invested;

  const history = useMemo(() => {
    const now = currentMonth();
    const months = Array.from({ length: range.months }, (_, i) =>
      addMonths(now, i - range.months + 1),
    );
    return patrimonyHistory(
      total,
      finance.transactions,
      finance.accounts,
      months,
    );
  }, [range, total, finance.transactions, finance.accounts]);

  const first = history[0]?.total ?? total;
  const change = total - first;
  const pastels = [colors.butter, colors.lavender, colors.mint];

  return (
    <Screen refreshing={finance.syncing} onRefresh={() => void finance.sync()}>
      <ScreenHeader
        title="Patrimônio"
        right={<HideValuesButton color={colors.ink} size={22} />}
      />
      <Card style={{ gap: space.lg }}>
        <View style={{ gap: 2 }}>
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            Total em contas e investimentos
          </Text>
          <Money value={total} size="hero" />
          {history.length > 1 && change !== 0 ? (
            <Text
              style={[
                type.smallStrong,
                { color: change > 0 ? colors.income : colors.onAlert },
              ]}
            >
              {change > 0 ? '↑' : '↓'} {formatMoney(Math.abs(change))}
              {first > 0
                ? ` (${change > 0 ? '+' : '−'}${formatPercent(Math.abs(change / first))})`
                : ''}{' '}
              em{' '}
              {range.key === 'Tudo'
                ? `${range.months} meses`
                : range.key === '1M'
                  ? '1 mês'
                  : range.key === '1A'
                    ? '1 ano'
                    : '6 meses'}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {RANGES.map((r) => (
            <Chip
              key={r.key}
              label={r.key}
              selected={r.key === rangeKey}
              onPress={() => setRangeKey(r.key)}
            />
          ))}
        </View>
        <LineChart
          label={`Evolução do patrimônio: de ${formatMoney(first)} para ${formatMoney(total)}`}
          points={history.map((h) => h.total)}
          labels={
            history.length > 7
              ? history
                  .filter((_, i) => i % 2 === history.length % 2)
                  .map((h) => monthShort(h.month))
              : history.map((h) => monthShort(h.month))
          }
          color={colors.lavender}
        />
        <Text style={[type.caption, { color: colors.inkSecondary }]}>
          Estimativa pelas movimentações das contas; investimentos contam pelo
          valor de hoje.
        </Text>
      </Card>

      {finance.investments.length ? (
        <View style={{ gap: space.md }}>
          <Text style={[type.section, { color: colors.ink }]}>
            Investimentos
          </Text>
          {finance.investments.map((inv, index) => (
            <View
              key={inv.id}
              style={{
                backgroundColor: pastels[index % pastels.length],
                borderRadius: radii.card,
                padding: space.lg,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  numberOfLines={2}
                  style={[type.itemTitle, { color: pastelInk }]}
                >
                  {inv.name}
                </Text>
                {inv.institution ? (
                  <Text style={[type.small, { color: 'rgba(22,23,27,0.6)' }]}>
                    {inv.institution}
                  </Text>
                ) : null}
              </View>
              <Money value={inv.balance} color={pastelInk} />
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.md }}>
        <Text style={[type.section, { color: colors.ink }]}>Contas</Text>
        <Card style={{ paddingVertical: space.sm }}>
          {money.map((account) => (
            <View
              key={account.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingVertical: 10,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: colors.surfaceMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={[type.smallStrong, { color: colors.ink }]}>
                  {initials(account.institution ?? account.name)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={[type.itemTitle, { color: colors.ink }]}
                >
                  {account.institution ?? account.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[type.small, { color: colors.inkSecondary }]}
                >
                  {account.type === 'cash'
                    ? account.name
                    : (ACCOUNT_LABEL[account.subtype ?? ''] ?? account.name)}
                </Text>
              </View>
              <Money value={account.balance} />
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
