import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { StackedBar } from '../../../src/design-system/charts';
import {
  Button,
  Card,
  Dot,
  EmptyState,
  HideValuesButton,
  Money,
  ProgressBar,
  Screen,
  SectionHeader,
} from '../../../src/design-system/components';
import { Icon } from '../../../src/design-system/Icon';
import { useColors } from '../../../src/design-system/theme';
import {
  fonts,
  pastelInk,
  radii,
  space,
  type,
} from '../../../src/design-system/tokens';
import { useAuth } from '../../../src/features/auth/AuthProvider';
import {
  StatTile,
  TransactionRow,
} from '../../../src/features/finance/components';
import { useFinance } from '../../../src/features/finance/FinanceProvider';
import {
  balanceChange,
  budgetLines,
  budgetTotals,
  cashBalance,
  compareNewestFirst,
  monthTotals,
  topWithRest,
  totalsByCategory,
} from '../../../src/features/finance/summary';
import {
  addMonths,
  currentMonth,
  daysLeftInMonth,
  greeting,
  monthName,
  monthShort,
  syncLabel,
} from '../../../src/shared/dates';
import { formatPercent } from '../../../src/shared/money';
import { usePrivacy } from '../../../src/design-system/privacy';

export default function Home() {
  const { money: formatMoney, compact: formatCompact } = usePrivacy();
  const colors = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const finance = useFinance();
  const month = currentMonth();

  const view = useMemo(() => {
    const { transactions, accounts, categories, budgets, investments } =
      finance;
    const balance = cashBalance(accounts);
    const invested = investments.reduce((acc, i) => acc + i.balance, 0);
    const lines = budgetLines(budgets, categories, transactions, month);
    return {
      balance,
      patrimony: balance + invested,
      delta: balanceChange(transactions, accounts, month),
      totals: monthTotals(transactions, month),
      spending: topWithRest(
        totalsByCategory(transactions, categories, [month]),
        4,
      ),
      budget: lines.length ? { ...budgetTotals(lines), lines } : null,
      latest: [...transactions].sort(compareNewestFirst).slice(0, 3),
    };
  }, [finance, month]);

  const lastSync = finance.connections
    .map((c) => c.lastSyncedAt)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1);
  const bankAccounts = finance.accounts.filter((a) => a.type !== 'cash').length;
  const syncLine = finance.syncing
    ? 'Sincronizando…'
    : lastSync
      ? `Sincronizado ${syncLabel(lastSync)} · ${bankAccounts} ${bankAccounts === 1 ? 'conta' : 'contas'}`
      : 'Nenhum banco conectado ainda';
  const short = monthShort(month);
  const previousName = monthName(addMonths(month, -1));
  const alertLine = view.budget?.lines.find((l) => l.status !== 'ok');

  return (
    <Screen refreshing={finance.syncing} onRefresh={() => void finance.sync()}>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.greeting, { color: colors.ink }]}>
            {greeting()},{' '}
            <Text style={{ fontFamily: fonts.extrabold }}>
              {user?.firstName}
            </Text>
          </Text>
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            {syncLine}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajustes"
          onPress={() => router.push('/ajustes')}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: colors.action,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              color: colors.onAction,
              fontFamily: fonts.bold,
              fontSize: 16,
            }}
          >
            {(user?.firstName[0] ?? 'C').toUpperCase()}
          </Text>
        </Pressable>
      </View>

      {finance.error ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void finance.sync()}
          style={{
            backgroundColor: colors.alert,
            borderRadius: radii.tile,
            padding: space.md,
            flexDirection: 'row',
            gap: space.sm,
            alignItems: 'center',
          }}
        >
          <Icon name="refresh" size={16} color={colors.onAlert} />
          <Text style={[type.small, { color: colors.onAlert, flex: 1 }]}>
            {finance.error} Toque para tentar de novo.
          </Text>
        </Pressable>
      ) : null}

      <View
        style={{
          backgroundColor: colors.butter,
          borderRadius: radii.hero,
          padding: space.xxl,
          gap: space.lg,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.xs,
            }}
          >
            <Text style={[type.bodyStrong, { color: pastelInk }]}>
              Saldo em contas
            </Text>
            <HideValuesButton color={pastelInk} />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/patrimonio')}
            style={{
              backgroundColor: 'rgba(255,255,255,0.6)',
              borderRadius: radii.pill,
              paddingHorizontal: space.md,
              paddingVertical: 6,
            }}
          >
            <Text style={[type.captionStrong, { color: pastelInk }]}>
              Patrimônio {formatCompact(view.patrimony)}
            </Text>
          </Pressable>
        </View>
        <View style={{ gap: 2 }}>
          <Text style={[type.small, { color: colors.onButter }]}>
            Total disponível
          </Text>
          <Money value={view.balance} size="hero" color={pastelInk} />
          {view.delta !== 0 ? (
            <Text style={[type.small, { color: colors.onButter }]}>
              {formatMoney(Math.abs(view.delta))}{' '}
              {view.delta > 0 ? 'a mais' : 'a menos'} que em {previousName}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button
            label="Lançamento"
            icon="plus"
            variant="pastelPrimary"
            onPress={() => router.push('/lancamento')}
            style={{ flex: 1 }}
          />
          <Button
            label="Ver contas"
            variant="onPastel"
            onPress={() => router.navigate('/patrimonio')}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <StatTile
          label={`Entradas em ${short}.`}
          value={view.totals.income}
          background={colors.mint}
          ink={colors.onMint}
          icon="arrowDownLeft"
          onPress={() => router.navigate('/extrato')}
        />
        <StatTile
          label={`Saídas em ${short}.`}
          value={view.totals.expense}
          background={colors.lavender}
          ink={colors.onLavender}
          icon="arrowUpRight"
          onPress={() => router.navigate('/extrato')}
        />
      </View>

      {finance.status === 'ready' && finance.connections.length === 0 ? (
        <EmptyState
          title="Conecte seu banco"
          message="Cole o ID da conexão do MeuPluggy em Ajustes para trazer contas, cartões e transações."
          action="Abrir ajustes"
          onAction={() => router.push('/ajustes')}
        />
      ) : null}

      <Card style={{ gap: space.lg }}>
        <SectionHeader
          title="Para onde foi o dinheiro"
          action="Ver tudo"
          onAction={() => router.navigate('/analise')}
        />
        <StackedBar
          segments={view.spending.map((row) => ({
            value: row.total,
            color: row.category.color,
          }))}
        />
        {view.spending.length ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm }}
          >
            {view.spending.map((row) => (
              <View
                key={row.category.id}
                style={{
                  width: '50%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.sm,
                }}
              >
                <Dot color={row.category.color} />
                <Text
                  numberOfLines={1}
                  style={[type.small, { color: colors.ink, flexShrink: 1 }]}
                >
                  {row.category.name}
                </Text>
                <Text style={[type.smallStrong, { color: colors.ink }]}>
                  {formatPercent(row.share)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            Nenhum gasto neste mês ainda.
          </Text>
        )}
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/orcamento')}
      >
        <Card style={{ gap: space.md }}>
          {view.budget ? (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text style={[type.section, { color: colors.ink }]}>
                  Orçamento de {monthName(month)}
                </Text>
                <Text style={[type.smallStrong, { color: colors.ink }]}>
                  {formatPercent(view.budget.ratio)} usado
                </Text>
              </View>
              <ProgressBar
                ratio={view.budget.ratio}
                color={view.budget.ratio > 1 ? colors.alertDot : colors.action}
                track={colors.surfaceMuted}
              />
              <Text style={[type.small, { color: colors.inkSecondary }]}>
                {view.budget.available >= 0
                  ? `${formatMoney(view.budget.available)} disponíveis`
                  : `${formatMoney(-view.budget.available)} acima do limite`}{' '}
                · {daysLeftInMonth(month)} dias restantes
              </Text>
              {alertLine ? (
                <View
                  style={{
                    backgroundColor: colors.alert,
                    borderRadius: radii.tile,
                    padding: space.md,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                  }}
                >
                  <Dot color={colors.alertDot} size={8} />
                  <Text
                    style={[type.small, { color: colors.onAlert, flex: 1 }]}
                  >
                    {alertLine.category.name} está em{' '}
                    {formatPercent(alertLine.ratio)} do limite
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
              }}
            >
              <Icon name="target" size={22} color={colors.ink} />
              <View style={{ flex: 1 }}>
                <Text style={[type.bodyStrong, { color: colors.ink }]}>
                  Defina um orçamento
                </Text>
                <Text style={[type.small, { color: colors.inkSecondary }]}>
                  Limites por categoria avisam quando o mês está apertando.
                </Text>
              </View>
              <Icon name="chevronRight" size={18} color={colors.inkSecondary} />
            </View>
          )}
        </Card>
      </Pressable>

      <Card style={{ gap: space.xs }}>
        <SectionHeader
          title="Últimas transações"
          action="Ver extrato"
          onAction={() => router.navigate('/extrato')}
        />
        {view.latest.length ? (
          view.latest.map((tx) => <TransactionRow key={tx.id} tx={tx} />)
        ) : (
          <Text
            style={[
              type.small,
              { color: colors.inkSecondary, paddingVertical: space.sm },
            ]}
          >
            {finance.status === 'loading'
              ? 'Carregando…'
              : 'Nenhuma transação ainda.'}
          </Text>
        )}
      </Card>
    </Screen>
  );
}
