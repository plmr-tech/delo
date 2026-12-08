const DAY_MS = 86_400_000;

const WEEKDAYS: Record<string, number> = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tuesday: 2, wed: 3, wednesday: 3,
  thu: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
  'вс': 0, 'воскресенье': 0, 'пн': 1, 'понедельник': 1, 'вт': 2, 'вторник': 2,
  'ср': 3, 'среда': 3, 'чт': 4, 'четверг': 4, 'пт': 5, 'пятница': 5, 'сб': 6, 'суббота': 6,
};

const NAMED_OFFSETS: Record<string, number> = {
  today: 0, tod: 0, 'сегодня': 0,
  tomorrow: 1, tom: 1, 'завтра': 1,
  'послезавтра': 2,
};

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function makeDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day);
  const exact = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return exact ? date : null;
}

function fromISODate(iso: string): Date {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function parseDate(input: string, now = new Date()): string | null {
  const s = input.trim().toLowerCase();
  const today = startOfDay(now);

  const named = NAMED_OFFSETS[s];
  if (named !== undefined) return toISODate(addDays(today, named));

  const weekday = WEEKDAYS[s];
  if (weekday !== undefined) {
    const diff = (weekday - today.getDay() + 7) % 7;
    return toISODate(addDays(today, diff === 0 ? 7 : diff));
  }

  const relative = /^\+?(\d+)([dw])$/.exec(s);
  if (relative) {
    const amount = Number(relative[1]) * (relative[2] === 'w' ? 7 : 1);
    return toISODate(addDays(today, amount));
  }

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (iso) {
    const date = makeDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    return date ? toISODate(date) : null;
  }

  const dotted = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d{2}))?$/.exec(s);
  if (dotted) {
    const day = Number(dotted[1]);
    const month = Number(dotted[2]);
    const yearText = dotted[3];
    if (yearText) {
      const year = yearText.length === 2 ? 2000 + Number(yearText) : Number(yearText);
      const date = makeDate(year, month, day);
      return date ? toISODate(date) : null;
    }
    let date = makeDate(today.getFullYear(), month, day);
    if (date && date < today) date = makeDate(today.getFullYear() + 1, month, day);
    return date ? toISODate(date) : null;
  }

  return null;
}

export function daysUntil(iso: string, now = new Date()): number {
  return Math.round((fromISODate(iso).getTime() - startOfDay(now).getTime()) / DAY_MS);
}

export function describeDue(iso: string, now = new Date()): string {
  const days = daysUntil(iso, now);
  if (days < 0) return `overdue ${-days}d`;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 7) return `in ${days}d`;
  return iso;
}
