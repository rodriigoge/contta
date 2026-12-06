import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { CategoryTile, Money } from '../../design-system/components';
import { Icon } from '../../design-system/Icon';
import { useColors } from '../../design-system/theme';
import { space, touch, type } from '../../design-system/tokens';
import {
  addMonths,
  currentMonth,
  monthLabel,
  type Month,
} from '../../shared/dates';
import { useFinance } from './FinanceProvider';
import { UNCATEGORIZED, type Transaction } from './types';

const TRANSFER_LOOK = { color: '#E4E1DA', icon: 'transfer' };

/** One line of the statement: category tile, description and amount. */
export function TransactionRow({
  tx,
  showDate,
}: {
  tx: Transaction;
  showDate?: string;
}) {
  const colors = useColors();
  const router = useRouter();
  const { categoryById, accounts } = useFinance();
  const category =
    (tx.categoryId && categoryById.get(tx.categoryId)) || UNCATEGORIZED;
  const account = accounts.find((a) => a.id === tx.accountId);
  const look =
    tx.kind === 'transfer' && !tx.categoryId ? TRANSFER_LOOK : category;
  const positive = tx.amount > 0;
  const installment =
    tx.totalInstallments && tx.totalInstallments > 1 && tx.installmentNumber
      ? ` · ${tx.installmentNumber}/${tx.totalInstallments}`
      : '';
  const meta = [
    tx.kind === 'transfer' && !tx.categoryId ? 'Transferência' : category.name,
    account?.institution ?? account?.name,
    showDate,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Abre os detalhes"
      onPress={() =>
        router.push({ pathname: '/transacao/[id]', params: { id: tx.id } })
      }
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: 10,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <CategoryTile color={look.color} icon={look.icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={1} style={[type.itemTitle, { color: colors.ink }]}>
          {tx.description}
        </Text>
        <Text
          numberOfLines={1}
          style={[type.small, { color: colors.inkSecondary }]}
        >
          {meta}
          {installment}
        </Text>
      </View>
      <Money
        value={tx.amount}
        showPlus
        color={
          tx.kind === 'transfer'
            ? colors.inkSecondary
            : positive
              ? colors.income
              : colors.ink
        }
      />
    </Pressable>
  );
}

/** "‹  Dezembro 2026  ›", never past the current month. */
export function MonthStepper({
  month,
  onChange,
  min,
}: {
  month: Month;
  onChange: (month: Month) => void;
  min?: Month;
}) {
  const colors = useColors();
  const canNext = month < currentMonth();
  const canPrev = !min || month > min;
  const arrow = (direction: -1 | 1, enabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction < 0 ? 'Mês anterior' : 'Próximo mês'}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={() => onChange(addMonths(month, direction))}
      style={{
        width: touch,
        height: touch,
        borderRadius: touch / 2,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: enabled ? 1 : 0.35,
      }}
    >
      <Icon
        name={direction < 0 ? 'chevronLeft' : 'chevronRight'}
        size={20}
        color={colors.ink}
      />
    </Pressable>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      {arrow(-1, canPrev)}
      <Text
        accessibilityRole="header"
        style={[type.section, { color: colors.ink }]}
      >
        {monthLabel(month)}
      </Text>
      {arrow(1, canNext)}
    </View>
  );
}

/** Small colored tile with a label and an amount, as Entradas / Saídas. */
export function StatTile({
  label,
  value,
  background,
  ink,
  icon,
  onPress,
}: {
  label: string;
  value: number;
  background: string;
  ink: string;
  icon: 'arrowDownLeft' | 'arrowUpRight';
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: background,
        borderRadius: 24,
        padding: space.lg,
        gap: space.md,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: 'rgba(255,255,255,0.65)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={18} color="#16171B" strokeWidth={2.4} />
      </View>
      <View style={{ gap: 2 }}>
        <Text style={[type.small, { color: ink }]}>{label}</Text>
        <Money value={value} size="medium" color="#16171B" />
      </View>
    </Pressable>
  );
}
