export type WeekStart = "monday" | "sunday";
export type CalendarAggregate = "sum" | "mean";

export interface CalendarEvent {
  at: Date | string;
  value: number;
}

export interface CalendarDay {
  key: string;
  year: number;
  month: number;
  day: number;
  column: number;
  isoWeek: number;
  value: number | null;
  missing: boolean;
}

const part = (instant: Date, timeZone: string, type: Intl.DateTimeFormatPartTypes): string => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(instant);
  return parts.find((item) => item.type === type)?.value ?? "";
};

export const localDateKey = (instant: Date, timeZone: string): string => {
  const year = part(instant, timeZone, "year");
  const month = part(instant, timeZone, "month");
  const day = part(instant, timeZone, "day");
  return `${year}-${month}-${day}`;
};

const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

const weekdayIndex = (year: number, month: number, day: number): number =>
  new Date(Date.UTC(year, month - 1, day)).getUTCDay();

export const isoWeekNumber = (year: number, month: number, day: number): number => {
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
};

const columnFor = (weekday: number, weekStartsOn: WeekStart): number => {
  if (weekStartsOn === "sunday") {
    return weekday;
  }
  return (weekday + 6) % 7;
};

export const aggregateCalendarValues = (
  values: readonly number[],
  mode: CalendarAggregate,
): number | null => {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) {
    return null;
  }
  const sum = finite.reduce((total, value) => total + value, 0);
  return mode === "mean" ? sum / finite.length : sum;
};

/** Iterates civil dates. It does not step instants by 24 hours. */
export const calendarDays = (options: {
  year: number;
  timeZone: string;
  weekStartsOn?: WeekStart;
  aggregate?: CalendarAggregate;
  events?: readonly CalendarEvent[];
}): CalendarDay[] => {
  const weekStartsOn = options.weekStartsOn ?? "monday";
  const aggregate = options.aggregate ?? "sum";
  const grouped = new Map<string, number[]>();
  for (const event of options.events ?? []) {
    const instant = event.at instanceof Date ? event.at : new Date(event.at);
    if (Number.isNaN(instant.getTime()) || !Number.isFinite(event.value)) {
      continue;
    }
    const key = localDateKey(instant, options.timeZone);
    const bucket = grouped.get(key) ?? [];
    bucket.push(event.value);
    grouped.set(key, bucket);
  }

  const days: CalendarDay[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const count = daysInMonth(options.year, month);
    for (let day = 1; day <= count; day += 1) {
      const key = `${options.year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const value = aggregateCalendarValues(grouped.get(key) ?? [], aggregate);
      days.push({
        key,
        year: options.year,
        month,
        day,
        column: columnFor(weekdayIndex(options.year, month, day), weekStartsOn),
        isoWeek: isoWeekNumber(options.year, month, day),
        value,
        missing: value == null,
      });
    }
  }
  return days;
};
