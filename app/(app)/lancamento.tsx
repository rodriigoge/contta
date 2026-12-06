import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import {
  Button,
  CategoryTile,
  Chip,
  IconButton,
  Screen,
  ScreenHeader,
  TextField,
} from '../../src/design-system/components';
import { useColors } from '../../src/design-system/theme';
import {
  fonts,
  pastelInk,
  radii,
  space,
  type,
} from '../../src/design-system/tokens';
import { useFinance } from '../../src/features/finance/FinanceProvider';
import { addDays, dayHeading, today } from '../../src/shared/dates';
import { parseMoneyInput } from '../../src/shared/money';

type EntryKind = 'expense' | 'income';

export default function NewEntry() {
  const colors = useColors();
  const router = useRouter();
  const finance = useFinance();
  const [kind, setKind] = useState<EntryKind>('expense');
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const moneyAccounts = useMemo(
    () => finance.accounts.filter((a) => a.type !== 'credit'),
    [finance.accounts],
  );
  const [accountId, setAccountId] = useState(
    () =>
      moneyAccounts.find((a) => a.type === 'cash')?.id ??
      moneyAccounts[0]?.id ??
      '',
  );
  const [date, setDate] = useState(today());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = finance.categories.filter((c) => c.kind === kind);
  const value = parseMoneyInput(amountText);

  async function save() {
    if (!value) return setError('Informe um valor maior que zero.');
    if (!description.trim()) return setError('Escreva uma descrição.');
    if (!accountId) return setError('Escolha a conta.');
    setSaving(true);
    setError(null);
    try {
      await finance.addEntry({
        accountId,
        date,
        description,
        value,
        kind,
        categoryId,
      });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setSaving(false);
    }
  }

  return (
    <Screen withTabBar={false}>
      <ScreenHeader
        title="Novo lançamento"
        right={
          <IconButton
            icon="close"
            label="Fechar"
            onPress={() => router.back()}
          />
        }
      />

      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: 'row',
          backgroundColor: colors.surface,
          borderRadius: 24,
          padding: 4,
        }}
      >
        {(['expense', 'income'] as const).map((k) => {
          const selected = k === kind;
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => {
                setKind(k);
                setCategoryId(null);
              }}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected
                  ? k === 'expense'
                    ? colors.lavender
                    : colors.mint
                  : 'transparent',
              }}
            >
              <Text
                style={[
                  type.label,
                  { color: selected ? pastelInk : colors.inkSecondary },
                ]}
              >
                {k === 'expense' ? 'Saída' : 'Entrada'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ alignItems: 'center', gap: space.xs }}>
        <Text style={[type.small, { color: colors.inkSecondary }]}>Valor</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text
            style={{
              color: colors.ink,
              fontFamily: fonts.semibold,
              fontSize: 22,
            }}
          >
            R${' '}
          </Text>
          <TextInput
            accessibilityLabel="Valor"
            value={amountText}
            onChangeText={(text) => setAmountText(text.replace(/[^\d,.]/g, ''))}
            placeholder="0,00"
            placeholderTextColor={colors.inkSecondary}
            keyboardType="decimal-pad"
            autoFocus
            style={{
              color: colors.ink,
              fontFamily: fonts.extrabold,
              fontSize: 44,
              letterSpacing: -1,
              minWidth: 120,
              padding: 0,
            }}
          />
        </View>
      </View>

      <TextField
        label="Descrição"
        value={description}
        onChangeText={setDescription}
        placeholder={
          kind === 'expense' ? 'Ex.: Feira de domingo' : 'Ex.: Freela'
        }
        maxLength={200}
      />

      <View style={{ gap: 6 }}>
        <Text style={[type.small, { color: colors.inkSecondary }]}>Conta</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm }}
        >
          {moneyAccounts.map((a) => (
            <Chip
              key={a.id}
              label={a.type === 'cash' ? a.name : (a.institution ?? a.name)}
              selected={a.id === accountId}
              onPress={() => setAccountId(a.id)}
            />
          ))}
        </ScrollView>
      </View>

      <View style={{ gap: 6 }}>
        <Text style={[type.small, { color: colors.inkSecondary }]}>Data</Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.surface,
            borderRadius: radii.tile,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 4,
          }}
        >
          <IconButton
            icon="chevronLeft"
            label="Dia anterior"
            onPress={() => setDate(addDays(date, -1))}
          />
          <Text
            style={[
              type.label,
              { color: colors.ink, flex: 1, textAlign: 'center' },
            ]}
          >
            {dayHeading(date)}
          </Text>
          <View style={{ opacity: date >= today() ? 0.35 : 1 }}>
            <IconButton
              icon="chevronRight"
              label="Próximo dia"
              onPress={() => date < today() && setDate(addDays(date, 1))}
            />
          </View>
        </View>
      </View>

      <View style={{ gap: space.md }}>
        <Text style={[type.small, { color: colors.inkSecondary }]}>
          Categoria
        </Text>
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg }}
        >
          {categories.map((c) => {
            const selected = c.id === categoryId;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="radio"
                accessibilityLabel={c.name}
                accessibilityState={{ selected }}
                onPress={() => setCategoryId(selected ? null : c.id)}
                style={{ width: '25%', alignItems: 'center', gap: 6 }}
              >
                <View
                  style={{
                    padding: 3,
                    borderRadius: 20,
                    borderWidth: 2,
                    borderColor: selected ? colors.ink : 'transparent',
                  }}
                >
                  <CategoryTile color={c.color} icon={c.icon} size={48} />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    type.caption,
                    {
                      color: colors.ink,
                      fontFamily: selected ? fonts.bold : fonts.regular,
                    },
                  ]}
                >
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[type.small, { color: colors.danger }]}
        >
          {error}
        </Text>
      ) : null}
      <Button
        label="Salvar lançamento"
        loading={saving}
        onPress={() => void save()}
      />
    </Screen>
  );
}
