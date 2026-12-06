// Brazilian real formatting without relying on Intl data on the device.

export type MoneyParts = {
  sign: '' | '-' | '+';
  integer: string;
  cents: string;
};

export function moneyParts(value: number, showPlus = false): MoneyParts {
  const cents = Math.round(Math.abs(value) * 100);
  const integer = Math.floor(cents / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 && cents > 0 ? '-' : showPlus && cents > 0 ? '+' : '';
  return { sign, integer, cents: String(cents % 100).padStart(2, '0') };
}

/** "R$ 1.234,56", "−R$ 58,90" or "+R$ 8.900,00". */
export function formatMoney(value: number, showPlus = false): string {
  const { sign, integer, cents } = moneyParts(value, showPlus);
  const prefix = sign === '-' ? '−' : sign;
  return `${prefix}R$ ${integer},${cents}`;
}

/** Short form for charts and chips: "R$ 6,6 mil", "R$ 820". */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  }
  if (abs >= 10_000) return `${sign}R$ ${Math.round(abs / 1000)} mil`;
  if (abs >= 1000) {
    return `${sign}R$ ${(abs / 1000).toFixed(1).replace('.', ',')} mil`;
  }
  return `${sign}R$ ${Math.round(abs)}`;
}

/**
 * Reads what the user typed ("1.234,5", "58,90", "12") into a number.
 * Returns null for anything that is not a positive amount.
 */
export function parseMoneyInput(text: string): number | null {
  const cleaned = text.replace(/[^\d,.]/g, '');
  if (!cleaned) return null;
  const lastComma = cleaned.lastIndexOf(',');
  const normalized =
    lastComma >= 0
      ? cleaned.slice(0, lastComma).replace(/[.,]/g, '') +
        '.' +
        cleaned.slice(lastComma + 1).replace(/[.,]/g, '')
      : cleaned.replace(/\./g, '');
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}
