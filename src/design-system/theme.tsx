import Storage from 'expo-sqlite/kv-store';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { darkColors, lightColors, type ColorPalette } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export type Theme = {
  colors: ColorPalette;
  scheme: ColorScheme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const THEME_KEY = 'contta.theme';
const VALID = new Set<ThemePreference>(['system', 'light', 'dark']);

// Synchronous so the first frame already uses the chosen theme.
function readPreference(): ThemePreference {
  try {
    const value = Storage.getItemSync(THEME_KEY);
    return value && VALID.has(value as ThemePreference)
      ? (value as ThemePreference)
      : 'system';
  } catch {
    return 'system';
  }
}

// Without a provider (tests) everything renders light.
const ThemeContext = createContext<Theme>({
  colors: lightColors,
  scheme: 'light',
  preference: 'system',
  setPreference: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setStored] = useState<ThemePreference>(readPreference);

  const setPreference = useCallback((next: ThemePreference) => {
    setStored(next);
    try {
      Storage.setItemSync(THEME_KEY, next);
    } catch {
      // Falls back to the system theme on the next launch.
    }
  }, []);

  const scheme: ColorScheme =
    preference === 'system'
      ? system === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const value = useMemo<Theme>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      scheme,
      preference,
      setPreference,
    }),
    [scheme, preference, setPreference],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export function useColors(): ColorPalette {
  return useContext(ThemeContext).colors;
}

/**
 * Themed StyleSheet.create: the factory runs once per palette.
 *   const useStyles = makeStyles((c) => ({ title: { color: c.ink } }));
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (colors: ColorPalette) => T,
) {
  const cache = new Map<ColorPalette, T>();
  return function useStyles(): T {
    const colors = useColors();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create(factory(colors));
      cache.set(colors, styles);
    }
    return styles;
  };
}
