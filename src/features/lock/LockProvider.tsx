import * as LocalAuthentication from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

// The app locks when it opens and after more than a minute in the
// background. Unlocking uses the phone's biometrics or, as a fallback,
// its PIN, pattern or password.

const LOCK_KEY = 'contta.lock';
const RELOCK_AFTER_MS = 60 * 1000;

type LockState = {
  enabled: boolean;
  locked: boolean;
  /** False when the phone has no biometrics nor screen lock set up. */
  available: boolean;
  unlock: () => Promise<boolean>;
  setEnabled: (enabled: boolean) => Promise<void>;
};

const LockContext = createContext<LockState>({
  enabled: false,
  locked: false,
  available: false,
  unlock: async () => true,
  setEnabled: async () => {},
});

function readEnabled(): boolean {
  try {
    return Storage.getItemSync(LOCK_KEY) !== 'off';
  } catch {
    return true;
  }
}

async function deviceSecured(): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

async function authenticate(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Desbloquear o Contta',
    cancelLabel: 'Cancelar',
    // Lets the phone offer its PIN when biometrics fail or are missing.
    disableDeviceFallback: false,
  });
  return result.success;
}

export function LockProvider({ children }: { children: ReactNode }) {
  const [enabled, setStoredEnabled] = useState(readEnabled);
  const [available, setAvailable] = useState(false);
  const [locked, setLocked] = useState(enabled);
  const backgroundAt = useRef<number | null>(null);
  const prompting = useRef(false);

  useEffect(() => {
    void deviceSecured().then((secured) => {
      setAvailable(secured);
      // Nothing to unlock with: never keep the user out of the app.
      if (!secured) setLocked(false);
    });
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      // The system prompt itself sends the app to the background briefly.
      if (prompting.current) return;
      if (state === 'background') {
        backgroundAt.current = Date.now();
      } else if (state === 'active' && backgroundAt.current !== null) {
        const away = Date.now() - backgroundAt.current;
        backgroundAt.current = null;
        if (enabled && available && away > RELOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [enabled, available]);

  const unlock = useCallback(async () => {
    if (prompting.current) return false;
    prompting.current = true;
    try {
      const ok = await authenticate();
      if (ok) setLocked(false);
      return ok;
    } catch {
      return false;
    } finally {
      prompting.current = false;
    }
  }, []);

  const setEnabled = useCallback(async (next: boolean) => {
    // Turning it off asks for the lock first, so it cannot be skipped.
    if (!next) {
      prompting.current = true;
      try {
        if (!(await authenticate())) return;
      } finally {
        prompting.current = false;
      }
    }
    setStoredEnabled(next);
    try {
      Storage.setItemSync(LOCK_KEY, next ? 'on' : 'off');
    } catch {
      // Stays as chosen until the app closes.
    }
  }, []);

  const value = useMemo<LockState>(
    () => ({
      enabled,
      locked: enabled && locked,
      available,
      unlock,
      setEnabled,
    }),
    [enabled, locked, available, unlock, setEnabled],
  );
  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
}

export function useLock(): LockState {
  return useContext(LockContext);
}
