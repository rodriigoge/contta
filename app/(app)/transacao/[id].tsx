import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import {
  Button,
  Card,
  CategoryTile,
  EmptyState,
  Money,
  Screen,
  ScreenHeader,
  Sheet,
  TextField,
} from '../../../src/design-system/components';
import { Icon } from '../../../src/design-system/Icon';
import { useColors } from '../../../src/design-system/theme';
import { space, type } from '../../../src/design-system/tokens';
import { useFinance } from '../../../src/features/finance/FinanceProvider';
import { suggestPattern } from '../../../src/features/finance/summary';
import {
  UNCATEGORIZED,
  type Category,
} from '../../../src/features/finance/types';
import { dayHeading } from '../../../src/shared/dates';

const KIND_LABEL = {
  expense: 'Saída',
  income: 'Entrada',
  transfer: 'Transferência',
};

export default function TransactionDetail() {
  const colors = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const finance = useFinance();
  const tx = finance.transactions.find((t) => t.id === id);
  const [picking, setPicking] = useState(false);
  const [makeRule, setMakeRule] = useState(true);
  const [pattern, setPattern] = useState(() =>
    tx ? suggestPattern(tx.description) : '',
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!tx) {
    return (
      <Screen withTabBar={false}>
        <ScreenHeader title="Transação" onBack={() => router.back()} />
        <EmptyState
          title="Transação não encontrada"
          message="Ela pode ter sido removida pelo banco."
        />
      </Screen>
    );
  }

  const category =
    (tx.categoryId && finance.categoryById.get(tx.categoryId)) || UNCATEGORIZED;
  const account = finance.accounts.find((a) => a.id === tx.accountId);
  const rule = pattern.trim().toLowerCase();
  const ruleValid =
    rule.length >= 2 &&
    rule.length <= 80 &&
    tx.description.toLowerCase().includes(rule);

  async function choose(next: Category) {
    if (!tx) return;
    setBusy(true);
    setMessage(null);
    try {
      const changed = await finance.setCategory(
        tx,
        next,
        makeRule && ruleValid ? rule : undefined,
      );
      setPicking(false);
      setMessage(
        makeRule && ruleValid
          ? `Regra salva: “${rule}” vai para ${next.name}${changed > 1 ? ` (${changed} transações atualizadas)` : ''}.`
          : `Categoria alterada para ${next.name}.`,
      );
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : 'Não foi possível mudar a categoria.',
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Excluir lançamento?', 'Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          finance
            .deleteEntry(tx!.id)
            .then(() => router.back())
            .catch((e: unknown) =>
              setMessage(
                e instanceof Error ? e.message : 'Não foi possível excluir.',
              ),
            );
        },
      },
    ]);
  }

  const details: [string, string][] = [
    ['Data', dayHeading(tx.date)],
    [
      'Conta',
      account
        ? account.institution
          ? `${account.institution} · ${account.name}`
          : account.name
        : '—',
    ],
    ['Tipo', KIND_LABEL[tx.kind]],
    [
      'Origem',
      tx.source === 'manual' ? 'Lançamento manual' : 'Open Finance (MeuPluggy)',
    ],
  ];
  if (tx.totalInstallments && tx.totalInstallments > 1) {
    details.push([
      'Parcela',
      `${tx.installmentNumber ?? '?'} de ${tx.totalInstallments}`,
    ]);
  }
  if (tx.status === 'PENDING') details.push(['Situação', 'Pendente']);

  return (
    <Screen withTabBar={false}>
      <ScreenHeader title="Transação" onBack={() => router.back()} />
      <View
        style={{
          alignItems: 'center',
          gap: space.sm,
          paddingVertical: space.md,
        }}
      >
        <CategoryTile color={category.color} icon={category.icon} size={56} />
        <Text
          style={[
            type.body,
            { color: colors.inkSecondary, textAlign: 'center' },
          ]}
        >
          {tx.description}
        </Text>
        <Money
          value={tx.amount}
          size="large"
          showPlus
          color={
            tx.amount > 0 && tx.kind !== 'transfer' ? colors.income : colors.ink
          }
        />
      </View>

      <Pressable accessibilityRole="button" onPress={() => setPicking(true)}>
        <Card
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        >
          <CategoryTile color={category.color} icon={category.icon} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[type.small, { color: colors.inkSecondary }]}>
              Categoria
            </Text>
            <Text style={[type.bodyStrong, { color: colors.ink }]}>
              {category.name}
            </Text>
          </View>
          <Text style={[type.label, { color: colors.ink }]}>Mudar</Text>
          <Icon name="chevronRight" size={18} color={colors.inkSecondary} />
        </Card>
      </Pressable>
      {message ? (
        <Text
          accessibilityRole="alert"
          style={[type.small, { color: colors.inkSecondary }]}
        >
          {message}
        </Text>
      ) : null}

      <Card style={{ gap: space.md }}>
        {details.map(([label, value]) => (
          <View
            key={label}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: space.lg,
            }}
          >
            <Text style={[type.small, { color: colors.inkSecondary }]}>
              {label}
            </Text>
            <Text
              style={[
                type.smallStrong,
                { color: colors.ink, flexShrink: 1, textAlign: 'right' },
              ]}
            >
              {value}
            </Text>
          </View>
        ))}
      </Card>

      {tx.source === 'manual' ? (
        <Button
          label="Excluir lançamento"
          variant="danger"
          icon="trash"
          onPress={confirmDelete}
        />
      ) : null}

      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title="Escolha a categoria"
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        >
          <View style={{ flex: 1 }}>
            <Text style={[type.bodyStrong, { color: colors.ink }]}>
              Lembrar para as próximas
            </Text>
            <Text style={[type.small, { color: colors.inkSecondary }]}>
              Transações com este texto vão para a mesma categoria.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Lembrar para as próximas"
            value={makeRule}
            onValueChange={setMakeRule}
          />
        </View>
        {makeRule ? (
          <TextField
            label="Texto da descrição"
            value={pattern}
            onChangeText={setPattern}
            autoCapitalize="none"
            error={
              rule && !ruleValid
                ? 'Use de 2 a 80 letras que aparecem na descrição.'
                : null
            }
          />
        ) : null}
        {finance.categories.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void choose(c)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              opacity: pressed || busy ? 0.6 : 1,
            })}
          >
            <CategoryTile color={c.color} icon={c.icon} size={40} />
            <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
              {c.name}
            </Text>
            {c.id === tx.categoryId ? (
              <Icon name="check" size={18} color={colors.ink} />
            ) : null}
          </Pressable>
        ))}
      </Sheet>
    </Screen>
  );
}
