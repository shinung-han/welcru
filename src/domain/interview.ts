import { addDays, daysBetween, formatClock, formatDay, isWeekend, weekdayOf } from "./dates";
import { REVIEW_ITEMS, type Applicant, type IsoDate, type Review, type Workplace } from "./types";

export type Slot = { on: IsoDate; at: string };

/** 아직 살아 있는 면접 약속. 면접 전에 취소하거나 결과를 정한 사람의 시간은 다시 비워 둔다. */
export const interviewsOf = (w: Workplace) =>
  w.applicants
    .flatMap((a) => (a.interview && (!a.outcome || a.interview.attended !== undefined) ? [{ a, i: a.interview }] : []))
    .sort((x, y) => `${x.i.on} ${x.i.at}`.localeCompare(`${y.i.on} ${y.i.at}`));

/** 내일부터 열려 있고 비어 있는 면접 시간 */
export function openSlots(w: Workplace, limit = Infinity, from = addDays(w.today, 1)): Slot[] {
  const taken = new Set(interviewsOf(w).map(({ i }) => `${i.on} ${i.at}`));
  const slots: Slot[] = [];
  for (let d = 0; d < 14; d += 1) {
    const on = addDays(from, d);
    if (isWeekend(on)) continue;
    for (const at of w.interviewTimes.times) {
      if (w.interviewTimes.closed.includes(`${weekdayOf(on)} ${at}`) || taken.has(`${on} ${at}`)) continue;
      slots.push({ on, at });
      if (slots.length >= limit) return slots;
    }
  }
  return slots;
}
export const formatSlot = (s: Slot) => `${formatDay(s.on)} ${formatClock(s.at)}`;

/** 다음 평일. 금요일이면 월요일이다. */
export function nextWorkday(date: IsoDate): IsoDate {
  let d = addDays(date, 1);
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}

/** 면접을 봤는데 결정하지 않은 사람 */
export const undecided = (w: Workplace) =>
  interviewsOf(w).filter(({ a, i }) => i.attended && !a.outcome && !a.request).map(({ a }) => a);

/** 면접 뒤 이만큼 지나면 "결정이 늦어진 지원자"로 알린다. */
export const LATE_DAYS = 2;
export const daysSinceInterview = (a: Applicant, today: IsoDate) =>
  a.interview?.attended ? daysBetween(a.interview.on, today) : 0;

export const emptyReview = (by: string, on: IsoDate): Review => ({
  memo: "", by, on,
  scores: Object.fromEntries(REVIEW_ITEMS.map((k) => [k, { score: null, why: "" }])) as Review["scores"],
});
export const totalScore = (r: Review) => REVIEW_ITEMS.reduce((n, k) => n + (r.scores[k].score ?? 0), 0);
export const missingItems = (r?: Review) => REVIEW_ITEMS.filter((k) => !r || r.scores[k].score === null);

/** 지원서와 문자로 받은 답에서 비어 있는 것만 면접에서 묻게 한다. 답이 있으면 다시 묻지 않는다. */
export function questionsToAsk(a: Applicant, w: Workplace): { q: string; why: string }[] {
  const list: { q: string; why: string }[] = [];
  const early = w.shifts.find((s) => a.answers?.shifts.includes(s.id));
  if (a.answers?.experience === "처음") {
    list.push({ q: "하루 동안 하는 일을 설명해 드렸는데, 궁금하거나 걱정되는 일이 있나요?", why: "비슷한 일이 처음이라고 답했습니다" });
  } else {
    list.push({ q: "예전에 하던 일에서 손님이 화를 낼 때 어떻게 하셨나요?", why: `지원서에 "${a.note || "경력 없음"}"만 적혀 있습니다` });
  }
  list.push({ q: "늦거나 빠질 일이 생기면 어떻게 알리셨나요?", why: "약속과 시간에 대한 답이 없습니다" });
  if (early && a.answers?.weekend === "격주") {
    list.push({ q: `${early.name} 근무는 격주로 주말에 하루 일합니다. 어려운 주가 있나요?`, why: "주말은 격주로 가능하다고 답했습니다" });
  }
  return list;
}
