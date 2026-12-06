import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Bars } from '../../../src/design-system/charts';
import {
  Button,
  Card,
  CategoryTile,
  EmptyState,
  Money,
  ProgressBar,
  Screen,
  ScreenHeader,
  Segmented,
} from '../../../src/design-system/components';
import { useColors } from '../../../src/design-system/theme';
import {
  pastelInk,
  radii,
  space,
  type,
} from '../../../src/design-system/tokens';
import { TransactionRow } from '../../../src/features/finance/components';
import { useFinance } from '../../../src/features/finance/FinanceProvider';
import {
  compareNewestFirst,
  futureInstallments,
  openCycle,
  topWithRest,
  totalsByCategory,
} from '../../../src/features/finance/summary';
import type { Account } from '../../../src/features/finance/types';
import {
  currentMonth,
  monthName,
  monthOf,
  shortDate,
  today,
} from '../../../src/shared/dates';
import { usePrivacy } from '../../../src/design-system/privacy';

type Tab = 'past' | 'current' | 'next';

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

function CreditCard({
  account,
  index,
  width,
  selected,
  onPress,
}: {
  account: Account;
  index: number;
  width: number;
  selected: boolean;
  onPress: () => void;
}) {
  const { money: formatMoney } = usePrivacy();
  const colors = useColors();
  // The first card is black, the others pastel, as in the layout.
  const dark = index === 0;
  const background = dark
    ? '#16171B'
    : [colors.lavender, colors.butter, colors.mint][(index - 1) % 3];
  const ink = dark ? '#FFFFFF' : pastelInk;
  const soft = dark ? 'rgba(255,255,255,0.65)' : 'rgba(22,23,27,0.6)';
  const limit = account.creditLimit ?? 0;
  const available = account.availableCreditLimit ?? 0;
  const dueMonth = account.billDueDate
    ? monthOf(account.billDueDate)
    : currentMonth();
  const dates = [
    account.billCloseDate ? `Fecha ${shortDate(account.billCloseDate)}` : null,
    account.billDueDate ? `Vence ${shortDate(account.billDueDate)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        width,
        backgroundColor: background,
        borderRadius: radii.hero,
        padding: space.xl,
        gap: space.md,
        opacity: selected ? 1 : 0.75,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text
          numberOfLines={1}
          style={[type.bodyStrong, { color: ink, flex: 1 }]}
        >
          {account.name}
        </Text>
        <View
          style={{
            borderRadius: radii.pill,
            paddingHorizontal: space.md,
            paddingVertical: 4,
            backgroundColor: dark
              ? 'rgba(255,255,255,0.14)'
              : 'rgba(255,255,255,0.6)',
          }}
        >
          <Text style={[type.captionStrong, { color: ink }]}>Aberta</Text>
        </View>
      </View>
      <View style={{ gap: 2 }}>
        <Text style={[type.small, { color: soft }]}>
          Fatura de {monthName(dueMonth)}
        </Text>
        <Money value={Math.max(0, account.balance)} size="large" color={ink} />
        {dates ? (
          <Text style={[type.small, { color: soft }]}>{dates}</Text>
        ) : null}
      </View>
      {limit > 0 ? (
        <View style={{ gap: 6 }}>
          <ProgressBar
            ratio={(limit - available) / limit}
            color={dark ? colors.butter : pastelInk}
            track={dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.55)'}
            height={6}
          />
          <Text style={[type.caption, { color: soft }]}>
            {formatMoney(available)} de limite livre
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function Cards() {
  const { money: formatMoney } = usePrivacy();
  const colors = useColors();
  const finance = useFinance();
  const { width } = useWindowDimensions();
  const cards = useMemo(
    () => finance.accounts.filter((a) => a.type === 'credit'),
    [finance.accounts],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('current');
  const [showAll, setShowAll] = useState(false);
  const card = cards.find((c) => c.id === selectedId) ?? cards[0];
  const cardWidth = Math.min(340, width - space.xl * 2 - 28);

  const cycle = useMemo(
    () =>
      card
        ? openCycle(finance.transactions, card, today()).sort(
            compareNewestFirst,
          )
        : [],
    [card, finance.transactions],
  );
  const purchases = cycle.filter(
    (tx) => tx.kind === 'expense' && tx.amount < 0,
  );
  const byCategory = useMemo(() => {
    const months = [...new Set(cycle.map((tx) => monthOf(tx.date)))];
    return topWithRest(totalsByCategory(cycle, finance.categories, months), 3);
  }, [cycle, finance.categories]);
  const installments = useMemo(
    () =>
      card
        ? futureInstallments(
            finance.transactions,
            card.id,
            card.billDueDate ? monthOf(card.billDueDate) : currentMonth(),
            tab === 'next' ? 6 : 3,
          )
        : [],
    [card, finance.transactions, tab],
  );
  const bills = useMemo(
    () => (card ? finance.bills.filter((b) => b.accountId === card.id) : []),
    [card, finance.bills],
  );

  if (!card) {
    return (
      <Screen
        refreshing={finance.syncing}
        onRefresh={() => void finance.sync()}
      >
        <ScreenHeader title="Cartões" />
        <EmptyState
          title="Nenhum cartão"
          message="Os cartões de crédito aparecem aqui quando a conexão do MeuPluggy incluir algum."
        />
      </Screen>
    );
  }

  return (
    <Screen refreshing={finance.syncing} onRefresh={() => void finance.sync()}>
      <ScreenHeader title="Cartões" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + space.md}
        decelerationRate="fast"
        style={{ marginHorizontal: -space.xl }}
        contentContainerStyle={{ gap: space.md, paddingHorizontal: space.xl }}
      >
        {cards.map((c, index) => (
          <CreditCard
            key={c.id}
            account={c}
            index={index}
            width={cardWidth}
            selected={c.id === card.id}
            onPress={() => {
              setSelectedId(c.id);
              setShowAll(false);
            }}
          />
        ))}
      </ScrollView>

      <Segmented
        label="Faturas"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'past', label: 'Anteriores' },
          { value: 'current', label: 'Atual' },
          { value: 'next', label: 'Próximas' },
        ]}
      />

      {tab === 'current' ? (
        <>
          <Card style={{ gap: space.md }}>
            <View
              style={{ flexDirection: 'row', justifyContent: 'space-between' }}
            >
              <Text style={[type.section, { color: colors.ink }]}>
                Por categoria
              </Text>
              <Text style={[type.small, { color: colors.inkSecondary }]}>
                {purchases.length}{' '}
                {purchases.length === 1 ? 'compra' : 'compras'}
              </Text>
            </View>
            {byCategory.length ? (
              byCategory.map((row) => (
                <View
                  key={row.category.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                  }}
                >
                  <CategoryTile
                    color={row.category.color}
                    icon={row.category.icon}
                    size={36}
                  />
                  <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
                    {row.category.name}
                  </Text>
                  <Text style={[type.bodyStrong, { color: colors.ink }]}>
                    {formatMoney(row.total)}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[type.small, { color: colors.inkSecondary }]}>
                Nenhuma compra nesta fatura ainda.
              </Text>
            )}
          </Card>
          <InstallmentsCard items={installments} />
          {showAll ? (
            <Card style={{ paddingVertical: space.xs }}>
              {cycle.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  showDate={shortDate(tx.date)}
                />
              ))}
            </Card>
          ) : (
            <Button
              label="Ver todas as compras da fatura"
              variant="outline"
              disabled={cycle.length === 0}
              onPress={() => setShowAll(true)}
            />
          )}
        </>
      ) : null}

      {tab === 'past' ? (
        bills.length ? (
          <Card style={{ gap: space.xs, paddingVertical: space.md }}>
            {bills.map((bill) => (
              <View
                key={bill.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: space.sm,
                  gap: space.md,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[type.itemTitle, { color: colors.ink }]}>
                    {capitalize(monthName(monthOf(bill.dueDate)))}{' '}
                    {bill.dueDate.slice(0, 4)}
                  </Text>
                  <Text style={[type.small, { color: colors.inkSecondary }]}>
                    Venceu {shortDate(bill.dueDate)}
                  </Text>
                </View>
                <Money value={bill.totalAmount} />
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState
            title="Sem faturas anteriores"
            message="O banco ainda não enviou o histórico de faturas deste cartão."
          />
        )
      ) : null}

      {tab === 'next' ? <InstallmentsCard items={installments} /> : null}
    </Screen>
  );
}

function InstallmentsCard({
  items,
}: {
  items: { month: string; total: number }[];
}) {
  const { compact: formatCompact } = usePrivacy();
  const colors = useColors();
  const any = items.some((i) => i.total > 0);
  return (
    <Card style={{ gap: space.lg }}>
      <Text style={[type.section, { color: colors.ink }]}>
        Parcelas nas próximas faturas
      </Text>
      {any ? (
        <Bars
          color={colors.lavender}
          highlight={colors.action}
          items={items.map((i) => ({
            label: capitalize(monthName(i.month)).slice(
              0,
              items.length > 3 ? 3 : undefined,
            ),
            value: i.total,
            caption: formatCompact(i.total),
          }))}
        />
      ) : (
        <Text style={[type.small, { color: colors.inkSecondary }]}>
          Nenhuma compra parcelada pela frente.
        </Text>
      )}
    </Card>
  );
}
