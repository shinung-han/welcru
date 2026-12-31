import { formatHour } from "./dates";
import type { Shift } from "./types";

const hours = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
};
const clock = (h: number) => {
  const m = Math.round(h * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** 눈금 글자가 겹치지 않는 간격(시간) */
const MIN_TICK = 2.5;

/** 배치판 가로축. 가장 이른 시작부터 가장 늦은 끝까지를 0~100%로 바꾼다. */
export function buildTimeline(shifts: Shift[]) {
  const spans = shifts.map((s) => {
    const from = hours(s.start);
    const to = hours(s.end);
    return { from, to: to <= from ? to + 24 : to };
  });
  const min = Math.min(...spans.map((s) => s.from));
  const max = Math.max(...spans.map((s) => s.to));
  const at = (h: number) => ((h - min) / (max - min)) * 100;
  const ticks: number[] = [];
  for (const h of [...new Set(spans.flatMap((s) => [s.from, s.to]))].sort((a, b) => a - b)) {
    if (h === max || ((ticks.length === 0 || h - ticks[ticks.length - 1] >= MIN_TICK) && max - h >= MIN_TICK)) ticks.push(h);
  }
  return {
    bars: spans.map((s) => ({ left: at(s.from), width: at(s.to) - at(s.from) })),
    ticks: ticks.map((h) => ({
      left: at(h),
      label: `${h >= 24 ? "다음 날 " : ""}${formatHour(clock(h % 24))}`,
    })),
  };
}
