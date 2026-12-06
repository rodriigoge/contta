import type { TextStyle } from 'react-native';

// Layout v1 (canvas "Contta — Layout v1"): warm off-white ground, white
// cards, pastel highlight cards, black pill actions and a floating white
// navigation bar whose active tab is a black pill.

export type ColorPalette = {
  canvas: string;
  surface: string;
  surfaceMuted: string;
  ink: string;
  inkSecondary: string;
  border: string;
  divider: string;
  action: string;
  onAction: string;
  /** Translucent fill for secondary buttons on pastel cards. */
  onPastelFill: string;
  butter: string;
  onButter: string;
  lavender: string;
  onLavender: string;
  mint: string;
  onMint: string;
  alert: string;
  onAlert: string;
  alertDot: string;
  income: string;
  danger: string;
  navBackground: string;
  navBorder: string;
  navIdle: string;
  overlay: string;
};

export const lightColors: ColorPalette = {
  canvas: '#F4F2EE',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEDE8',
  ink: '#16171B',
  inkSecondary: '#6B6B70',
  border: '#E2DFD8',
  divider: '#F0EEE9',
  action: '#16171B',
  onAction: '#FFFFFF',
  onPastelFill: 'rgba(22,23,27,0.08)',
  butter: '#FBE8A6',
  onButter: '#4A4636',
  lavender: '#DCD6FB',
  onLavender: '#4C4672',
  mint: '#D4EDE5',
  onMint: '#3C5A50',
  alert: '#FDEBD8',
  onAlert: '#B2490A',
  alertDot: '#C4560E',
  income: '#1F7A3A',
  danger: '#B42318',
  navBackground: '#FFFFFF',
  navBorder: '#E9E6DF',
  navIdle: '#6B6B70',
  overlay: 'rgba(22,23,27,0.4)',
};

export const darkColors: ColorPalette = {
  canvas: '#0F0F11',
  surface: '#1C1C1F',
  surfaceMuted: '#26262B',
  ink: '#F4F2EE',
  inkSecondary: '#A1A1A8',
  border: '#2E2E33',
  divider: '#26262B',
  action: '#F4F2EE',
  onAction: '#0F0F11',
  onPastelFill: 'rgba(22,23,27,0.1)',
  // Pastel cards keep their light fill and dark text in both themes.
  butter: '#FBE8A6',
  onButter: '#4A4636',
  lavender: '#DCD6FB',
  onLavender: '#4C4672',
  mint: '#D4EDE5',
  onMint: '#3C5A50',
  alert: '#3A2A1E',
  onAlert: '#F6A878',
  alertDot: '#F6A878',
  income: '#7FD69A',
  danger: '#FF8A80',
  navBackground: '#1C1C1F',
  navBorder: '#2A2A2F',
  navIdle: '#A1A1A8',
  overlay: 'rgba(0,0,0,0.6)',
};

/** Text and icons drawn on top of any pastel card or category color. */
export const pastelInk = '#16171B';

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const type = {
  screenTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -1,
  },
  greeting: {
    fontFamily: fonts.regular,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  section: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24 },
  itemTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  captionStrong: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };

export const radii = {
  hero: 28,
  card: 24,
  tile: 16,
  icon: 14,
  pill: 999,
};

export const touch = 44;
