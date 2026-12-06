import Storage from 'expo-sqlite/kv-store';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { formatCompact, formatMoney } from '../shared/money';

// "Olhinho": hides every amount in the app, as banking apps do. The choice
// is kept on the device, so the app opens the way it was left.

const HIDE_KEY = 'contta.hideValues';
export const HIDDEN_AMOUNT = 'R$ ••••';

type Privacy = {
  hidden: boolean;
  toggle: () => void;
  /** formatMoney, or the mask while values are hidden. */
  money: (value: number, showPlus?: boolean) => string;
  /** formatCompact, or the mask while values are hidden. */
  compact: (value: number) => string;
};

function readHidden(): boolean {
  try {
    return Storage.getItemSync(HIDE_KEY) === 'on';
  } catch {
    return false;
  }
}

const visible: Privacy = {
  hidden: false,
  toggle: () => {},
  money: formatMoney,
  compact: formatCompact,
};

// Without a provider (tests) values show.
const PrivacyContext = createContext<Privacy>(visible);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(readHidden);

  const toggle = useCallback(() => {
    setHidden((current) => {
      const next = !current;
      try {
        Storage.setItemSync(HIDE_KEY, next ? 'on' : 'off');
      } catch {
        // Stays as chosen until the app closes.
      }
      return next;
    });
  }, []);

  const value = useMemo<Privacy>(
    () =>
      hidden
        ? {
            hidden,
            toggle,
            money: () => HIDDEN_AMOUNT,
            compact: () => HIDDEN_AMOUNT,
          }
        : { ...visible, toggle },
    [hidden, toggle],
  );
  return (
    <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
  );
}

export function usePrivacy(): Privacy {
  return useContext(PrivacyContext);
}
