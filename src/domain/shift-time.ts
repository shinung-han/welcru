import type { Shift } from "./types";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isTime = (text: string) => TIME.test(text);

/** 적는 동안의 모습. 숫자 네 개가 모이면 쌍점을 넣는다. "0930" → "09:30" */
export function typeTime(text: string): string {
  const d = text.replace(/\D/g, "").slice(0, 4);
  return d.length === 4 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}

/** 다 적은 뒤의 모습. "9" → "09:00", "930" → "09:30". 시각이 아니면 적은 그대로 둔다. */
export function finishTime(text: string): string {
  const d = text.replace(/\D/g, "");
  if (!d) return text;
  const full = d.length <= 2 ? `${d.padStart(2, "0")}00` : d.padStart(4, "0");
  const time = `${full.slice(0, 2)}:${full.slice(2, 4)}`;
  return isTime(time) ? time : text;
}

/** 시작이 이른 순서. 시작이 같으면 끝이 이른 순서다. 아직 다 적지 않은 시간대는 맨 아래에 둔다. */
export function sortShifts<T extends Pick<Shift, "start" | "end">>(shifts: T[]): T[] {
  const minutes = (t: string) => (isTime(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : Infinity);
  const end = (s: T) => minutes(s.end) + (s.end <= s.start ? 1440 : 0);
  const order = (a: number, b: number) => (a === b ? 0 : a - b);
  return [...shifts].sort((a, b) => order(minutes(a.start), minutes(b.start)) || order(end(a), end(b)));
}
