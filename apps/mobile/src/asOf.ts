const SEOUL = "Asia/Seoul";

export type CalendarDate = { year: number; month: number; day: number };

export type AsOfCopy = {
  text: string;
  accessibilityLabel: string;
  delayed: boolean;
};

export function calendarDate(value: string): CalendarDate | null {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isRealDate(year, month, day)) return null;
    return { year, month, day };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SEOUL,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(parsed);
  const year = numberPart(parts, "year");
  const month = numberPart(parts, "month");
  const day = numberPart(parts, "day");
  if (year == null || month == null || day == null) return null;
  return { year, month, day };
}

export function asOfCopy(value: string, publishedAsOf?: string | null): AsOfCopy | null {
  const date = calendarDate(value);
  if (!date) return null;
  const published = publishedAsOf ? calendarDate(publishedAsOf) : null;
  const delayed = published != null && dateKey(date) < dateKey(published);
  const text = delayed ? `${date.month}/${date.day} 종가 기준 · 업데이트 지연` : `${date.month}/${date.day} 종가 기준`;
  const accessibilityLabel = delayed
    ? `${date.month}월 ${date.day}일 종가 기준, 업데이트 지연`
    : `${date.month}월 ${date.day}일 종가 기준`;
  return { text, accessibilityLabel, delayed };
}

export function earliestDate(values: Array<string | null | undefined>): string | null {
  let best: { sort: string; raw: string } | null = null;
  for (const value of values) {
    if (!value) continue;
    const date = calendarDate(value);
    if (!date) continue;
    const sort = dateKey(date);
    if (!best || sort < best.sort) best = { sort, raw: value };
  }
  return best?.raw ?? null;
}

export function onOrBeforePublished(value: string, publishedAsOf: string | null | undefined): boolean {
  if (!publishedAsOf) return true;
  const date = calendarDate(value);
  const published = calendarDate(publishedAsOf);
  if (!date || !published) return true;
  return dateKey(date) <= dateKey(published);
}

export function sameCalendarDate(left: string, right: string): boolean {
  const a = calendarDate(left);
  const b = calendarDate(right);
  if (!a || !b) return false;
  return dateKey(a) === dateKey(b);
}

function dateKey(date: CalendarDate): string {
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

function isRealDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

function numberPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number | null {
  const raw = parts.find((part) => part.type === type)?.value;
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
