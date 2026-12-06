import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import {
  Button,
  Card,
  IconButton,
  Screen,
  ScreenHeader,
  Segmented,
  TextField,
} from '../../src/design-system/components';
import {
  useColors,
  useTheme,
  type ThemePreference,
} from '../../src/design-system/theme';
import { space, type } from '../../src/design-system/tokens';
import { signOut, useAuth } from '../../src/features/auth/AuthProvider';
import {
  clearFinanceCache,
  useFinance,
} from '../../src/features/finance/FinanceProvider';
import { useLock } from '../../src/features/lock/LockProvider';
import { syncLabel } from '../../src/shared/dates';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS_LABEL: Record<string, string> = {
  UPDATED: 'Atualizada',
  UPDATING: 'Atualizando',
  LOGIN_ERROR: 'Precisa entrar de novo no MeuPluggy',
  OUTDATED: 'Desatualizada',
  WAITING_USER_INPUT: 'Esperando confirmação no MeuPluggy',
};

export default function Settings() {
  const colors = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const finance = useFinance();
  const lock = useLock();
  const { preference, setPreference } = useTheme();
  const [itemId, setItemId] = useState('');
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  async function link() {
    const id = itemId.trim();
    if (!UUID.test(id)) {
      setLinkError('O ID tem o formato 8-4-4-4-12, como 1a2b3c4d-....');
      return;
    }
    setLinking(true);
    setLinkError(null);
    try {
      await finance.linkItem(id);
      setItemId('');
    } catch (e) {
      setLinkError(
        e instanceof Error ? e.message : 'Não foi possível conectar.',
      );
    } finally {
      setLinking(false);
    }
  }

  function unlink(id: string, name: string) {
    Alert.alert(
      `Remover ${name}?`,
      'As contas, cartões e transações dessa conexão saem do Contta. Seus lançamentos manuais continuam. No MeuPluggy nada muda.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () => {
            finance
              .unlinkItem(id)
              .catch((e: unknown) =>
                Alert.alert(
                  'Não foi possível remover',
                  e instanceof Error ? e.message : '',
                ),
              );
          },
        },
      ],
    );
  }

  function confirmSignOut() {
    Alert.alert(
      'Sair do Contta?',
      'Você vai precisar entrar de novo neste celular.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: () => {
            if (user) clearFinanceCache(user.id);
            void signOut();
          },
        },
      ],
    );
  }

  return (
    <Screen withTabBar={false}>
      <ScreenHeader title="Ajustes" onBack={() => router.back()} />

      <View style={{ gap: space.md }}>
        <Text style={[type.section, { color: colors.ink }]}>Conexões</Text>
        {finance.connections.map((c) => {
          const name = c.connectorName ?? 'Conexão';
          return (
            <Card key={c.id} style={{ gap: space.sm }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[type.bodyStrong, { color: colors.ink }]}>
                    {name}
                  </Text>
                  <Text style={[type.small, { color: colors.inkSecondary }]}>
                    {c.lastSyncedAt
                      ? `Sincronizada ${syncLabel(c.lastSyncedAt)}`
                      : 'Ainda não sincronizada'}
                    {c.status && STATUS_LABEL[c.status]
                      ? ` · ${STATUS_LABEL[c.status]}`
                      : ''}
                  </Text>
                </View>
                <IconButton
                  icon="trash"
                  label={`Remover ${name}`}
                  onPress={() => unlink(c.id, name)}
                />
              </View>
              {c.lastSyncError ? (
                <Text style={[type.small, { color: colors.danger }]}>
                  {c.lastSyncError}
                </Text>
              ) : null}
            </Card>
          );
        })}
        {finance.connections.length ? (
          <Button
            label="Sincronizar agora"
            icon="refresh"
            variant="outline"
            loading={finance.syncing}
            onPress={() => void finance.sync()}
          />
        ) : null}
        <Card style={{ gap: space.md }}>
          <Text style={[type.bodyStrong, { color: colors.ink }]}>
            Adicionar conexão
          </Text>
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            No MeuPluggy, abra a conexão do banco e copie o ID dela (item ID).
            Cole aqui: o Contta passa a buscar contas, cartões, faturas e
            investimentos dessa conexão.
          </Text>
          <TextField
            label="ID da conexão"
            value={itemId}
            onChangeText={setItemId}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="00000000-0000-0000-0000-000000000000"
            error={linkError}
          />
          <Button
            label="Conectar"
            icon="link"
            loading={linking}
            onPress={() => void link()}
          />
        </Card>
        {finance.error ? (
          <Text style={[type.small, { color: colors.danger }]}>
            {finance.error}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space.md }}>
        <Text style={[type.section, { color: colors.ink }]}>Segurança</Text>
        <Card
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        >
          <View style={{ flex: 1 }}>
            <Text style={[type.bodyStrong, { color: colors.ink }]}>
              Bloquear com biometria
            </Text>
            <Text style={[type.small, { color: colors.inkSecondary }]}>
              {lock.available
                ? 'Pede a digital ou o PIN do celular ao abrir o app.'
                : 'Configure digital ou bloqueio de tela no celular para usar.'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Bloquear com biometria"
            value={lock.enabled && lock.available}
            disabled={!lock.available}
            onValueChange={(next) => void lock.setEnabled(next)}
          />
        </Card>
      </View>

      <View style={{ gap: space.md }}>
        <Text style={[type.section, { color: colors.ink }]}>Aparência</Text>
        <Segmented<ThemePreference>
          label="Tema"
          value={preference}
          onChange={setPreference}
          options={[
            { value: 'system', label: 'Sistema' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Escuro' },
          ]}
        />
      </View>

      <View style={{ gap: space.md }}>
        <Text style={[type.section, { color: colors.ink }]}>Conta</Text>
        <Card style={{ gap: space.md }}>
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            {user?.email}
          </Text>
          <Button
            label="Sair"
            icon="logout"
            variant="danger"
            onPress={confirmSignOut}
          />
        </Card>
      </View>
    </Screen>
  );
}
