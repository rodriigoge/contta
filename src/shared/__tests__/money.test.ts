import {
  formatCompact,
  formatMoney,
  formatPercent,
  moneyParts,
  parseMoneyInput,
} from '../money';

describe('money', () => {
  it('formats reais with thousands and cents', () => {
    expect(formatMoney(1234.56)).toBe('R$ 1.234,56');
    expect(formatMoney(-58.9)).toBe('−R$ 58,90');
    expect(formatMoney(8900, true)).toBe('+R$ 8.900,00');
    expect(formatMoney(0, true)).toBe('R$ 0,00');
    expect(formatMoney(-0.001)).toBe('R$ 0,00');
    expect(formatMoney(1234567.8)).toBe('R$ 1.234.567,80');
  });

  it('splits parts for the Money component', () => {
    expect(moneyParts(-12480.35)).toEqual({
      sign: '-',
      integer: '12.480',
      cents: '35',
    });
  });

  it('shortens big values', () => {
    expect(formatCompact(6600)).toBe('R$ 6,6 mil');
    expect(formatCompact(12480)).toBe('R$ 12 mil');
    expect(formatCompact(820.4)).toBe('R$ 820');
    expect(formatCompact(1_250_000)).toBe('R$ 1,3 mi');
    expect(formatCompact(-2500)).toBe('−R$ 2,5 mil');
  });

  it('reads typed amounts', () => {
    expect(parseMoneyInput('1.234,5')).toBe(1234.5);
    expect(parseMoneyInput('58,90')).toBe(58.9);
    expect(parseMoneyInput('12')).toBe(12);
    expect(parseMoneyInput('1.200')).toBe(1200);
    expect(parseMoneyInput('R$ 45,00')).toBe(45);
    expect(parseMoneyInput('0')).toBeNull();
    expect(parseMoneyInput('')).toBeNull();
    expect(parseMoneyInput('abc')).toBeNull();
  });

  it('rounds percentages', () => {
    expect(formatPercent(0.624)).toBe('62%');
  });
});
