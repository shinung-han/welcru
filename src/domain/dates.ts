import type { IsoDate } from "./types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const toUtc = (date: IsoDate) => new Date(`${date}T00:00:00Z`);

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const weekdayOf = (date: IsoDate) => WEEKDAYS[toUtc(date).getUTCDay()];
export const isWeekend = (date: IsoDate) => ["토", "일"].includes(weekdayOf(date));

/** "1월 14일" */
export function formatDay(date: IsoDate): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일`;
}
export const formatDayFull = (date: IsoDate) => `${formatDay(date)} ${weekdayOf(date)}요일`;

/** 그 주의 월요일 */
export function mondayOf(date: IsoDate): IsoDate {
  return addDays(date, -((toUtc(date).getUTCDay() + 6) % 7));
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "06:00" → "06시", "10:30" → "10시 30분" */
export function formatHour(time: string): string {
  const [h, m] = time.split(":");
  return m === "00" ? `${h}시` : `${h}시 ${m}분`;
}
export const formatHours = (s: { start: string; end: string }) =>
  `${formatHour(s.start)}~${formatHour(s.end)}`;
