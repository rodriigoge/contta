// Dates as local "YYYY-MM-DD" strings and months as "YYYY-MM", the same
// shape Postgres returns for date columns. No time zones involved.

export type Month = string; // "2026-12"

const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function parseISODate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(value: string, days: number): string {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function monthOf(value: string): Month {
  return value.slice(0, 7);
}

export function currentMonth(): Month {
  return monthOf(today());
}

export function addMonths(month: Month, delta: number): Month {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function daysInMonth(month: Month): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function monthStart(month: Month): string {
  return `${month}-01`;
}

export function monthEnd(month: Month): string {
  return `${month}-${pad(daysInMonth(month))}`;
}

/** "dezembro" */
export function monthName(month: Month): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1];
}

/** "Dezembro 2026" */
export function monthLabel(month: Month): string {
  const name = monthName(month);
  return `${name[0].toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
}

/** "dez" */
export function monthShort(month: Month): string {
  return monthName(month).slice(0, 3);
}

/** "Hoje, 6 de dezembro", "Ontem, 5 de dezembro" or "Qui, 4 de dezembro". */
export function dayHeading(value: string, now = today()): string {
  const date = parseISODate(value);
  const label = `${date.getDate()} de ${MONTH_NAMES[date.getMonth()]}`;
  if (value === now) return `Hoje, ${label}`;
  if (value === addDays(now, -1)) return `Ontem, ${label}`;
  return `${WEEKDAYS[date.getDay()]}, ${label}`;
}

/** "6 dez" */
export function shortDate(value: string): string {
  const date = parseISODate(value);
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)}`;
}

/** How far into the month a day is, 0..1, counting the day itself. */
export function monthProgress(month: Month, day = today()): number {
  if (monthOf(day) > month) return 1;
  if (monthOf(day) < month) return 0;
  return Number(day.slice(8, 10)) / daysInMonth(month);
}

export function daysLeftInMonth(month: Month, day = today()): number {
  if (monthOf(day) !== month)
    return monthOf(day) < month ? daysInMonth(month) : 0;
  return daysInMonth(month) - Number(day.slice(8, 10)) + 1;
}

export function greeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** "hoje, 06:12", "ontem, 21:40" or "4 dez, 08:00" for a timestamp. */
export function syncLabel(timestamp: string, now = new Date()): string {
  const date = new Date(timestamp);
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const day = toISODate(date);
  const todayValue = toISODate(now);
  if (day === todayValue) return `hoje, ${time}`;
  if (day === addDays(todayValue, -1)) return `ontem, ${time}`;
  return `${shortDate(day)}, ${time}`;
}
