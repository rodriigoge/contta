import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Text,
  View,
  type TextInput,
} from 'react-native';
import { Button, Screen, TextField } from '../src/design-system/components';
import { useColors } from '../src/design-system/theme';
import { space, type } from '../src/design-system/tokens';
import { Logo } from '../src/design-system/Logo';
import {
  signInWithEmail,
  signInWithGoogle,
} from '../src/features/auth/AuthProvider';

// Sign in once; afterwards the phone's lock opens the app. There is no
// sign-up: the account already exists in Supabase.
export default function SignIn() {
  const colors = useColors();
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordRef = useRef<TextInput>(null);

  async function run(kind: 'google' | 'email', action: () => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar.');
    } finally {
      setBusy(null);
    }
  }

  const submitEmail = () => {
    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }
    void run('email', () => signInWithEmail(email, password));
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen withTabBar={false} contentStyle={{ flexGrow: 1, paddingTop: 96 }}>
        <Logo size={64} />
        <View style={{ gap: space.sm }}>
          <Text
            accessibilityRole="header"
            style={[type.screenTitle, { color: colors.ink }]}
          >
            Contta
          </Text>
          <Text style={[type.body, { color: colors.inkSecondary }]}>
            Seus gastos e entradas, todos num lugar só.
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        {showEmail ? (
          <View style={{ gap: space.md }}>
            <TextField
              label="E-mail"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              label="Senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={submitEmail}
            />
            <Button
              label="Entrar"
              loading={busy === 'email'}
              onPress={submitEmail}
            />
          </View>
        ) : null}
        {error ? (
          <Text
            accessibilityRole="alert"
            style={[type.small, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}
        <View style={{ gap: space.md }}>
          <Button
            label="Entrar com Google"
            variant={showEmail ? 'outline' : 'primary'}
            loading={busy === 'google'}
            disabled={busy === 'email'}
            onPress={() => void run('google', signInWithGoogle)}
          />
          {!showEmail ? (
            <Button
              label="Entrar com e-mail"
              variant="outline"
              disabled={busy !== null}
              onPress={() => setShowEmail(true)}
            />
          ) : null}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
