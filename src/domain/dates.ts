import type { IsoDate } from "./types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const toUtc = (date: IsoDate) => new Date(`${date}T00:00:00Z`);

/** 달력에 있는 2000~2099년 날짜인지. 날짜 칸은 연도를 적는 도중의 값(0002년, 20270년)도 보내므로 저장하기 전에 거른다. */
export function isDate(date: unknown): date is IsoDate {
  if (typeof date !== "string" || !/^20\d\d-\d\d-\d\d$/.test(date)) return false;
  const d = toUtc(date);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = toUtc(date);
  if (Number.isNaN(d.getTime())) return date; // 잘못된 날짜 하나 때문에 화면이 멈추지 않게 한다.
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
/** "2026년 1월 5일" */
export const formatYearDay = (date: IsoDate) => `${date.slice(0, 4)}년 ${formatDay(date)}`;
/** "2027.1.14 (목)". 자리가 좁은 곳에서 연도까지 보여 줄 때 */
export const formatDateShort = (date: IsoDate) => `${date.split("-").map(Number).join(".")} (${weekdayOf(date)})`;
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

/** 몇 달 뒤. 그 달에 없는 날이면 말일로 맞춘다. */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const [y, m, d] = date.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 7);
  return `${first}-${String(Math.min(d, daysInMonth(first))).padStart(2, "0")}`;
}
export const daysBetween = (from: IsoDate, to: IsoDate) =>
  Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);

/** "14:30" → "오후 2시 30분" */
export function formatClock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시${m ? ` ${m}분` : ""}`;
}
/** "2027-01-14 10:05"를 오늘이면 "오늘 10:05", 아니면 "1월 11일 14:30"으로 */
export function formatStamp(at: string, today: IsoDate): string {
  const [date, time] = at.split(" ");
  return `${date === today ? "오늘" : date === addDays(today, -1) ? "어제" : formatDay(date)}${time ? ` ${time}` : ""}`;
}
