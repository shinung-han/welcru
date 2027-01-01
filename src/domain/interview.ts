import { timesOf } from "./department";
import { addDays, daysBetween, formatClock, formatDay, isWeekend, weekdayOf } from "./dates";
import { holidayOf } from "./holidays";
import { REVIEW_ITEMS, type Applicant, type IsoDate, type Review, type Workplace } from "./types";

export type Slot = { on: IsoDate; at: string };

/** 아직 살아 있는 면접 약속. 면접 전에 취소하거나 결과를 정한 사람의 시간은 다시 비워 둔다. */
export const interviewsOf = (w: Workplace) =>
  w.applicants
    .flatMap((a) => (a.interview && (!a.outcome || a.interview.attended !== undefined) ? [{ a, i: a.interview }] : []))
    .sort((x, y) => `${x.i.on} ${x.i.at}`.localeCompare(`${y.i.on} ${y.i.at}`));

/** 관리자가 면접을 볼 수 없다고 정한 날 */
export const dayOffOf = (w: Workplace, on: IsoDate) => w.interviewTimes.daysOff?.find((d) => d.on === on);
/** 한 사람에 잡는 시간(분). 설정에서 바꾼다. */
export const INTERVIEW_MINUTES = 30;
export const minutesPer = (w: Workplace) => w.interviewTimes.minutes ?? INTERVIEW_MINUTES;
const minutes = (at: string) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3));
/** 그날 면접이 잡힌 사람 */
export const bookedOn = (w: Workplace, on: IsoDate) => interviewsOf(w).filter(({ i }) => i.on === on);
/** 시간이 겹치는 사람. 본인은 뺀다. */
export const clashesWith = (w: Workplace, slot: Slot, applicantId?: string) =>
  bookedOn(w, slot.on).filter(({ a, i }) => a.id !== applicantId && Math.abs(minutes(i.at) - minutes(slot.at)) < minutesPer(w)).map(({ a }) => a);
/** 매주 되풀이하는 기본에서 열려 있는지 */
export const openWeekly = (w: Workplace, day: string, at: string) => w.interviewTimes.times.includes(at) && !w.interviewTimes.closed.includes(`${day} ${at}`);
/** 그 날짜의 그 시각에 면접을 볼 수 있는지. 볼 수 없는 날, 그 날짜에만 정한 것, 매주 기본의 순서로 따른다. */
export const isOpen = (w: Workplace, { on, at }: Slot) =>
  !dayOffOf(w, on) && (w.interviewTimes.changes[`${on} ${at}`] ?? openWeekly(w, weekdayOf(on), at));
/** 닫은 시간에 이미 잡혀 있는 앞으로의 면접. 표에 없는 시각은 직접 적어 잡은 것이라 묻지 않는다. */
export const bookedClosed = (w: Workplace) =>
  interviewsOf(w).filter(({ i }) => i.on >= w.today && i.attended === undefined && (dayOffOf(w, i.on) || (w.interviewTimes.times.includes(i.at) && !isOpen(w, i))));
/** 그날 비어 있는 시간 */
export const freeTimes = (w: Workplace, on: IsoDate, applicantId?: string) =>
  w.interviewTimes.times.filter((at) => isOpen(w, { on, at }) && !clashesWith(w, { on, at }, applicantId).length);

/** 여러 명을 한꺼번에 잡을 때 차례로 쓰는 시간. 공휴일은 건너뛰고, 주말은 열어 둔 시간만 쓰며 4주까지 찾는다. */
export function openSlots(w: Workplace, limit = Infinity, from = addDays(w.today, 1)): Slot[] {
  const slots: Slot[] = [];
  for (let d = 0; d < 28; d += 1) {
    const on = addDays(from, d);
    if (holidayOf(on)) continue;
    for (const at of freeTimes(w, on)) {
      slots.push({ on, at });
      if (slots.length >= limit) return slots;
    }
  }
  return slots;
}
export const formatSlot = (s: Slot) => `${formatDay(s.on)} ${formatClock(s.at)}`;

/** 다음 평일. 금요일이면 월요일이고, 공휴일은 건너뛴다. */
export function nextWorkday(date: IsoDate): IsoDate {
  let d = addDays(date, 1);
  while (isWeekend(d) || holidayOf(d)) d = addDays(d, 1);
  return d;
}
/** 다음에 확인할 면접 날. 주말이나 공휴일에 잡은 면접이 먼저 있으면 그날이다. */
export const nextInterviewDay = (w: Workplace): IsoDate => {
  const day = nextWorkday(w.today);
  return interviewsOf(w).find(({ i }) => i.on > w.today && i.on < day && i.attended === undefined)?.i.on ?? day;
};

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
  const early = timesOf(w, a.dept).find((s) => a.answers?.shifts.includes(s.id));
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
