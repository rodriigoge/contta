import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Donut } from '../../../src/design-system/charts';
import {
  Card,
  Dot,
  Screen,
  ScreenHeader,
  Segmented,
} from '../../../src/design-system/components';
import { Icon } from '../../../src/design-system/Icon';
import { useColors } from '../../../src/design-system/theme';
import { radii, space, type } from '../../../src/design-system/tokens';
import { useFinance } from '../../../src/features/finance/FinanceProvider';
import {
  totalsByCategory,
  type CategoryTotal,
} from '../../../src/features/finance/summary';
import {
  addMonths,
  currentMonth,
  monthName,
  monthShort,
  type Month,
} from '../../../src/shared/dates';
import { formatPercent } from '../../../src/shared/money';
import { usePrivacy } from '../../../src/design-system/privacy';

type Span = 'month' | 'quarter' | 'year';
type Period = { key: string; label: string; caption: string; months: Month[] };

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
const range = (end: Month, count: number) =>
  Array.from({ length: count }, (_, i) => addMonths(end, i - count + 1));

/** Periods to choose from, oldest first; the last one is the current. */
function periodsFor(span: Span, now: Month): Period[] {
  if (span === 'month') {
    return range(now, 12).map((m) => ({
      key: m,
      label: capitalize(monthName(m)),
      caption: `em ${monthName(m)}`,
      months: [m],
    }));
  }
  if (span === 'quarter') {
    return [9, 6, 3, 0].map((back) => {
      const months = range(addMonths(now, -back), 3);
      const label = `${monthShort(months[0])}–${monthShort(months[2])}`;
      return { key: months[2], label, caption: `de ${label}`, months };
    });
  }
  const year = now.slice(0, 4);
  const months = range(now, Number(now.slice(5, 7)));
  return [{ key: year, label: year, caption: `em ${year}`, months }];
}

function previousOf(period: Period): Month[] {
  return period.months.map((m) => addMonths(m, -period.months.length));
}

export default function Analysis() {
  const { money: formatMoney, compact: formatCompact } = usePrivacy();
  const colors = useColors();
  const router = useRouter();
  const finance = useFinance();
  const now = currentMonth();
  const carousel = useRef<ScrollView>(null);
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [span, setSpan] = useState<Span>('month');
  const periods = useMemo(() => periodsFor(span, now), [span, now]);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const period =
    periods.find((p) => p.key === pickedKey) ?? periods[periods.length - 1];

  const rows = useMemo(
    () =>
      totalsByCategory(
        finance.transactions,
        finance.categories,
        period.months,
        kind,
      ),
    [finance.transactions, finance.categories, period, kind],
  );
  const total = rows.reduce((acc, r) => acc + r.total, 0);

  const changes = useMemo(() => {
    if (span === 'year') return [];
    const before = new Map(
      totalsByCategory(
        finance.transactions,
        finance.categories,
        previousOf(period),
        kind,
      ).map((r) => [r.category.id, r.total]),
    );
    return rows
      .map((r) => ({ row: r, previous: before.get(r.category.id) ?? 0 }))
      .filter((c) => c.previous > 0)
      .map((c) => ({
        ...c,
        diff: c.row.total - c.previous,
        ratio: c.row.total / c.previous - 1,
      }))
      .filter((c) => Math.abs(c.diff) >= 1)
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, 3);
  }, [finance.transactions, finance.categories, period, kind, rows, span]);

  const kindWord = kind === 'expense' ? 'saídas' : 'entradas';
  const openCategory = (row: CategoryTotal) => {
    if (span !== 'month' || row.category.id === 'rest') return;
    router.navigate({
      pathname: '/extrato',
      params: { categoria: row.category.id, mes: period.months[0] },
    });
  };

  return (
    <Screen refreshing={finance.syncing} onRefresh={() => void finance.sync()}>
      <ScreenHeader
        title="Análise"
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mostrando ${kindWord}. Trocar`}
            onPress={() =>
              setKind((k) => (k === 'expense' ? 'income' : 'expense'))
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              height: 44,
              paddingHorizontal: space.lg,
              borderRadius: radii.pill,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={[type.label, { color: colors.ink }]}>
              {kind === 'expense' ? 'Saídas' : 'Entradas'}
            </Text>
            <Icon name="chevronDown" size={16} color={colors.ink} />
          </Pressable>
        }
      />
      <Segmented
        label="Período"
        value={span}
        onChange={(next) => {
          setSpan(next);
          setPickedKey(null);
        }}
        options={[
          { value: 'month', label: 'Mês' },
          { value: 'quarter', label: 'Trimestre' },
          { value: 'year', label: 'Ano' },
        ]}
      />
      {periods.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.xl }}
          contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl }}
          ref={carousel}
          onContentSizeChange={() =>
            carousel.current?.scrollToEnd({ animated: false })
          }
        >
          {periods.map((p) => {
            const selected = p.key === period.key;
            return (
              <Pressable
                key={p.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setPickedKey(p.key)}
                style={{
                  paddingHorizontal: space.md,
                  paddingVertical: space.sm,
                }}
              >
                <Text
                  style={[
                    selected ? type.section : type.body,
                    { color: selected ? colors.ink : colors.inkSecondary },
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <Card style={{ alignItems: 'center', gap: space.xl }}>
        <Donut
          label={`${formatMoney(total)} de ${kindWord} ${period.caption}`}
          segments={rows.map((r) => ({
            value: r.total,
            color: r.category.color,
          }))}
        >
          <Text style={[type.screenTitle, { color: colors.ink, fontSize: 28 }]}>
            {formatCompact(total)}
          </Text>
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            {kindWord} {period.caption}
          </Text>
        </Donut>
        {rows.length ? (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              rowGap: space.md,
              alignSelf: 'stretch',
            }}
          >
            {rows.map((row) => (
              <Pressable
                key={row.category.id}
                accessibilityRole={span === 'month' ? 'button' : undefined}
                accessibilityLabel={`${row.category.name}, ${formatMoney(row.total)}, ${formatPercent(row.share)}`}
                onPress={() => openCategory(row)}
                style={{
                  width: '50%',
                  flexDirection: 'row',
                  gap: space.sm,
                  paddingRight: space.sm,
                }}
              >
                <View style={{ paddingTop: 5 }}>
                  <Dot color={row.category.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={[type.small, { color: colors.inkSecondary }]}
                  >
                    {row.category.name}
                  </Text>
                  <Text style={[type.bodyStrong, { color: colors.ink }]}>
                    {formatMoney(row.total).replace(/,\d\d$/, '')}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            Nenhuma {kind === 'expense' ? 'saída' : 'entrada'} {period.caption}.
          </Text>
        )}
      </Card>

      {changes.length ? (
        <Card style={{ gap: space.md }}>
          <Text style={[type.section, { color: colors.ink }]}>
            Comparado{' '}
            {span === 'month'
              ? `a ${monthName(previousOf(period)[0])}`
              : 'ao trimestre anterior'}
          </Text>
          {changes.map((c) => {
            const up = c.diff > 0;
            // More spending is the bad direction; more income the good one.
            const good = kind === 'expense' ? !up : up;
            return (
              <View
                key={c.row.category.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                }}
              >
                <Dot color={c.row.category.color} />
                <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
                  {c.row.category.name}
                </Text>
                <View
                  style={{
                    borderRadius: radii.pill,
                    paddingHorizontal: space.md,
                    paddingVertical: 4,
                    backgroundColor: good ? colors.mint : colors.alert,
                  }}
                >
                  <Text
                    style={[
                      type.captionStrong,
                      { color: good ? colors.onMint : colors.onAlert },
                    ]}
                  >
                    {up ? '+' : '−'}
                    {formatPercent(Math.abs(c.ratio))} ·{' '}
                    {formatMoney(Math.abs(c.diff)).replace(/,\d\d$/, '')}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}
