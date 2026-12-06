import {
  addDays,
  addMonths,
  dayHeading,
  daysInMonth,
  daysLeftInMonth,
  greeting,
  monthEnd,
  monthLabel,
  monthProgress,
  shortDate,
  syncLabel,
} from '../dates';

describe('dates', () => {
  it('moves across months and years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-03', -12)).toBe('2025-03');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('knows month lengths', () => {
    expect(daysInMonth('2024-02')).toBe(29);
    expect(daysInMonth('2026-02')).toBe(28);
    expect(monthEnd('2026-12')).toBe('2026-12-31');
  });

  it('labels days and months in Portuguese', () => {
    expect(monthLabel('2026-12')).toBe('Dezembro 2026');
    expect(shortDate('2026-12-06')).toBe('6 dez');
    expect(dayHeading('2026-12-06', '2026-12-06')).toBe('Hoje, 6 de dezembro');
    expect(dayHeading('2026-12-05', '2026-12-06')).toBe('Ontem, 5 de dezembro');
    expect(dayHeading('2026-12-03', '2026-12-06')).toBe('Qui, 3 de dezembro');
  });

  it('measures how far the month went', () => {
    expect(monthProgress('2026-12', '2026-12-31')).toBe(1);
    expect(monthProgress('2026-11', '2026-12-06')).toBe(1);
    expect(monthProgress('2027-01', '2026-12-06')).toBe(0);
    expect(monthProgress('2026-12', '2026-12-06')).toBeCloseTo(6 / 31);
    expect(daysLeftInMonth('2026-12', '2026-12-06')).toBe(26);
    expect(daysLeftInMonth('2026-11', '2026-12-06')).toBe(0);
  });

  it('greets by the hour', () => {
    expect(greeting(6)).toBe('Bom dia');
    expect(greeting(13)).toBe('Boa tarde');
    expect(greeting(21)).toBe('Boa noite');
  });

  it('labels sync times', () => {
    const now = new Date(2026, 11, 6, 9, 0);
    expect(syncLabel(new Date(2026, 11, 6, 6, 12).toISOString(), now)).toBe(
      'hoje, 06:12',
    );
    expect(syncLabel(new Date(2026, 11, 5, 21, 40).toISOString(), now)).toBe(
      'ontem, 21:40',
    );
    expect(syncLabel(new Date(2026, 11, 2, 8, 0).toISOString(), now)).toBe(
      '2 dez, 08:00',
    );
  });
});
