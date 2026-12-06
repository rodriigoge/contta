import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { isAuthError, type User } from '@supabase/supabase-js';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../../shared/supabase/client';

// One user only: sign in once (Google or email and password created in the
// Supabase dashboard), then the device lock guards each opening. There is
// no sign-up screen on purpose.

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

GoogleSignin.configure({
  // The ID token's audience is the web client, which Supabase verifies.
  webClientId: googleWebClientId,
  iosClientId: googleIosClientId || undefined,
});

export type AuthUser = { id: string; email: string; firstName: string };

export class AuthFailure extends Error {}

function toAuthUser(user: User | null | undefined): AuthUser | null {
  if (!user) return null;
  const metadata = user.user_metadata ?? {};
  const email = user.email ?? '';
  const fullName =
    (typeof metadata.full_name === 'string' && metadata.full_name) ||
    (typeof metadata.name === 'string' && metadata.name) ||
    email.split('@')[0];
  return {
    id: user.id,
    email,
    firstName: fullName.trim().split(/\s+/)[0] ?? '',
  };
}

function toFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) return error;
  if (isAuthError(error)) {
    if (error.code === 'invalid_credentials') {
      return new AuthFailure('E-mail ou senha incorretos.');
    }
    if (error.status === 429) {
      return new AuthFailure(
        'Muitas tentativas. Aguarde um pouco e tente de novo.',
      );
    }
  }
  if (error instanceof TypeError) {
    return new AuthFailure(
      'Sem conexão. Verifique a internet e tente de novo.',
    );
  }
  if (isErrorWithCode(error)) {
    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return new AuthFailure(
        'Atualize o Google Play Services para entrar com Google.',
      );
    }
    // A misconfigured Android OAuth client (package or SHA-1) is code 10.
    if (error.code === '10' || error.code === 'DEVELOPER_ERROR') {
      return new AuthFailure(
        'Login com Google não configurado para este app. Veja o README.',
      );
    }
  }
  return new AuthFailure('Não foi possível entrar. Tente de novo.');
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<void> {
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
  } catch (error) {
    throw toFailure(error);
  }
}

/** False when the user closed the Google picker. */
export async function signInWithGoogle(): Promise<boolean> {
  if (!googleWebClientId) {
    throw new AuthFailure(
      'Login com Google não configurado: defina EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.',
    );
  }
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return false;
    const token = response.data.idToken;
    if (!token)
      throw new AuthFailure('O Google não retornou uma identificação válida.');
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token,
    });
    if (error) throw error;
    return true;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED)
      return false;
    throw toFailure(error);
  }
}

export async function signOut(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } finally {
    await GoogleSignin.signOut().catch(() => {});
  }
}

type AuthState = {
  status: 'loading' | 'signed-in' | 'signed-out';
  user: AuthUser | null;
};

const AuthContext = createContext<AuthState>({ status: 'loading', user: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    // Subscribe first so a change during the initial read is not missed.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser((previous) => {
        const next = toAuthUser(session?.user);
        // Token refreshes keep the same user: keep the same object too.
        return previous && next && previous.id === next.id ? previous : next;
      });
      setReady(true);
    });
    supabase.auth
      .getSession()
      .then(({ data: current }) => {
        if (!active) return;
        setUser((previous) => previous ?? toAuthUser(current.session?.user));
        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      status: !ready ? 'loading' : user ? 'signed-in' : 'signed-out',
      user,
    }),
    [ready, user],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
