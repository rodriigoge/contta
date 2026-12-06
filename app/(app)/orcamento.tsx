import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  Button,
  Card,
  CategoryTile,
  Money,
  ProgressBar,
  Screen,
  ScreenHeader,
  Sheet,
  TextField,
} from '../../src/design-system/components';
import { useColors } from '../../src/design-system/theme';
import { pastelInk, radii, space, type } from '../../src/design-system/tokens';
import { useFinance } from '../../src/features/finance/FinanceProvider';
import { budgetLines, budgetTotals } from '../../src/features/finance/summary';
import type { Category } from '../../src/features/finance/types';
import {
  currentMonth,
  daysInMonth,
  daysLeftInMonth,
  monthName,
} from '../../src/shared/dates';
import { formatPercent, parseMoneyInput } from '../../src/shared/money';
import { usePrivacy } from '../../src/design-system/privacy';

export default function Budget() {
  const { money: formatMoney } = usePrivacy();
  const colors = useColors();
  const router = useRouter();
  const finance = useFinance();
  const month = currentMonth();
  const [editing, setEditing] = useState<Category | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [limitText, setLimitText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = useMemo(
    () =>
      budgetLines(
        finance.budgets,
        finance.categories,
        finance.transactions,
        month,
      ),
    [finance.budgets, finance.categories, finance.transactions, month],
  );
  const totals = budgetTotals(lines);
  const daysLeft = daysLeftInMonth(month);
  const perDay = daysLeft > 0 ? Math.max(0, totals.available) / daysLeft : 0;
  const unbudgeted = finance.categories.filter(
    (c) =>
      c.kind === 'expense' &&
      !finance.budgets.some((b) => b.categoryId === c.id),
  );

  function open(category: Category) {
    const current = finance.budgets.find((b) => b.categoryId === category.id);
    setLimitText(current ? String(current.monthlyLimit).replace('.', ',') : '');
    setError(null);
    setChoosing(false);
    setEditing(category);
  }

  async function save(limit: number | null) {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await finance.setBudget(editing.id, limit);
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen withTabBar={false}>
      <ScreenHeader
        title={`Orçamento de ${monthName(month)}`}
        onBack={() => router.back()}
      />

      <View
        style={{
          backgroundColor: colors.lavender,
          borderRadius: radii.hero,
          padding: space.xxl,
          gap: space.sm,
        }}
      >
        <Text style={[type.small, { color: colors.onLavender }]}>
          {totals.available >= 0
            ? `Disponível até ${daysInMonth(month)} de ${monthName(month)}`
            : 'Acima do limite do mês'}
        </Text>
        <Money
          value={Math.abs(totals.available)}
          size="hero"
          color={pastelInk}
        />
        <Text style={[type.small, { color: colors.onLavender }]}>
          {formatMoney(totals.spent)} gastos de {formatMoney(totals.limit)}
        </Text>
        <View style={{ marginTop: space.sm }}>
          <ProgressBar
            ratio={totals.ratio}
            color={totals.ratio > 1 ? colors.alertDot : pastelInk}
            track="rgba(255,255,255,0.55)"
          />
        </View>
        {lines.length && totals.available > 0 ? (
          <Text style={[type.small, { color: pastelInk, marginTop: space.xs }]}>
            Dá para gastar {formatMoney(perDay)} por dia e fechar o mês no
            limite.
          </Text>
        ) : null}
      </View>

      <Card style={{ gap: space.lg }}>
        <Text style={[type.section, { color: colors.ink }]}>Por categoria</Text>
        {lines.length === 0 ? (
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            Nenhum limite ainda. Escolha uma categoria abaixo para começar.
          </Text>
        ) : null}
        {lines.map((line) => {
          const warn = line.status !== 'ok';
          return (
            <Pressable
              key={line.category.id}
              accessibilityRole="button"
              accessibilityHint="Editar o limite"
              onPress={() => open(line.category)}
              style={{ gap: space.sm }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                }}
              >
                <CategoryTile
                  color={line.category.color}
                  icon={line.category.icon}
                  size={36}
                />
                <Text style={[type.itemTitle, { color: colors.ink, flex: 1 }]}>
                  {line.category.name}
                </Text>
                <Text
                  style={[
                    type.smallStrong,
                    { color: warn ? colors.onAlert : colors.ink },
                  ]}
                >
                  {formatPercent(line.ratio)}
                </Text>
              </View>
              <ProgressBar
                ratio={line.ratio}
                color={warn ? colors.alertDot : line.category.color}
                track={colors.surfaceMuted}
                height={8}
              />
              <Text style={[type.caption, { color: colors.inkSecondary }]}>
                {formatMoney(line.spent)} de {formatMoney(line.limit)} ·{' '}
                {line.remaining >= 0
                  ? `restam ${formatMoney(line.remaining)}`
                  : `passou ${formatMoney(-line.remaining)}`}
              </Text>
            </Pressable>
          );
        })}
      </Card>

      {unbudgeted.length ? (
        <Button
          label="Definir limite para outra categoria"
          variant="outline"
          icon="plus"
          onPress={() => setChoosing(true)}
        />
      ) : null}

      <Sheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        title="Qual categoria?"
      >
        {unbudgeted.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            onPress={() => open(c)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
            }}
          >
            <CategoryTile color={c.color} icon={c.icon} size={40} />
            <Text style={[type.body, { color: colors.ink }]}>{c.name}</Text>
          </Pressable>
        ))}
      </Sheet>

      <Sheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `Limite de ${editing.name}` : ''}
      >
        <TextField
          label="Limite por mês (R$)"
          value={limitText}
          onChangeText={setLimitText}
          keyboardType="decimal-pad"
          placeholder="Ex.: 1.200,00"
          autoFocus
          error={error}
        />
        <Button
          label="Salvar limite"
          loading={saving}
          onPress={() => {
            const value = parseMoneyInput(limitText);
            if (!value) setError('Informe um valor maior que zero.');
            else void save(value);
          }}
        />
        {editing && finance.budgets.some((b) => b.categoryId === editing.id) ? (
          <Button
            label="Remover limite"
            variant="danger"
            disabled={saving}
            onPress={() => void save(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
