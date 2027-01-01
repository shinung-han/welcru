import { addDays, addMonths, daysInMonth, isWeekend } from "./dates";
import { holidayOf } from "./holidays";
import { ONBOARDING_STEPS, type Hire, type IsoDate, type OnboardingStep, type Workplace } from "./types";

export const PAPERS = ["등본", "사진", "통장사본"] as const;
export const TALK_STEPS: readonly OnboardingStep[] = ["7일째", "14일째", "30일째"];
/** 교육은 주말을 빼고 5일을 기본으로 한다. 사람마다 날짜를 고칠 수 있다. */
export const TRAIN_DAYS = 5;

/** 합격한 뒤의 단계. 교육비는 교육이 끝난 달의 말일에 급여와 함께 신청한다. */
export const PHASES: { name: "교육" | "발령" | "교육비" | "30일"; steps: OnboardingStep[] }[] = [
  { name: "교육", steps: ["위치 교육", "서류", "고객사 등록", "업무 교육", "사원증 발급", "결격사유 확인"] },
  { name: "발령", steps: ["사원증 전달", "근로계약서 작성", "본사 등록"] },
  { name: "교육비", steps: ["교육비 신청"] },
  { name: "30일", steps: ["7일째", "14일째", "30일째"] },
];
/** 교육 며칠째까지 할지 */
const TRAIN_DUE: Partial<Record<OnboardingStep, number>> = { "위치 교육": 2, 서류: 2, "고객사 등록": 3, "업무 교육": 5, "사원증 발급": 5, "결격사유 확인": 5 };
/** 발령일에서 며칠 떨어진 날까지 할지. 발령일이 1일째다. */
const START_DUE: Partial<Record<OnboardingStep, number>> = { "사원증 전달": 0, "근로계약서 작성": 0, "본사 등록": 0, "7일째": 6, "14일째": 13, "30일째": 29 };

/** 그날부터(back이면 거꾸로) 세어 n번째 평일 */
export function nthWorkday(date: IsoDate, n: number, back = false): IsoDate {
  let d = date;
  for (let left = n; ; d = addDays(d, back ? -1 : 1)) if (!isWeekend(d) && --left <= 0) return d;
}
/** 교육 기간. 교육 첫날을 정하지 않았으면 발령일 바로 앞 5일로 본다. */
export function trainingOf(h: Pick<Hire, "trainOn" | "trainEnd" | "startsOn">): { from: IsoDate; to: IsoDate } | null {
  const from = h.trainOn ?? (h.startsOn && nthWorkday(addDays(h.startsOn, -1), TRAIN_DAYS, true));
  if (!from) return null;
  return { from, to: h.trainEnd && h.trainEnd >= from ? h.trainEnd : nthWorkday(from, TRAIN_DAYS) };
}
/** 교육하는 날. 주말은 빼되, 첫날과 마지막 날로 고른 날은 주말이어도 넣는다. */
export function trainingDays(h: Hire): IsoDate[] {
  const t = trainingOf(h);
  const days: IsoDate[] = [];
  // 끝나는 날을 잘못 적어도 화면이 멈추지 않게 60일까지만 센다.
  for (let d = t?.from; t && d && d <= t.to && days.length < 60; d = addDays(d, 1)) if (!isWeekend(d) || d === t.from || d === t.to) days.push(d);
  return days;
}
/** 발령일이 교육이 끝난 다음 평일 그대로인지. 사람이 따로 고른 날과 구별해 알려 줄 때 쓴다. */
export const isAutoStart = (h: Pick<Hire, "trainOn" | "trainEnd" | "startsOn">) =>
  Boolean(h.trainOn && h.startsOn && h.startsOn === nthWorkday(addDays(trainingOf(h)!.to, 1), 1));
/** 교육이 끝난 다음 평일. 따로 정하지 않았을 때의 발령일이다. 이미 지난 날이면 사람이 정하게 비워 둔다. */
export function defaultStart(trainOn: IsoDate, today: IsoDate, trainEnd?: IsoDate): IsoDate | null {
  const day = nthWorkday(addDays(trainingOf({ trainOn, trainEnd, startsOn: null })!.to, 1), 1);
  return day > today ? day : null;
}

/** 그달의 마지막 평일. 본사에 급여를 신청하는 날로 본다. */
export function monthEndWorkday(date: IsoDate): IsoDate {
  const month = date.slice(0, 7);
  let d = `${month}-${daysInMonth(month)}`;
  while (isWeekend(d) || holidayOf(d)) d = addDays(d, -1);
  return d;
}
/** 교육비가 들어오는 날. 신청한 달의 다음 달 급여일이다. */
export function trainingPayday(h: Hire, payday: number): IsoDate | null {
  const due = dueOf(h, "교육비 신청");
  if (!due) return null;
  const done = h.done["교육비 신청"];
  const month = addMonths(`${(done && done > due ? done : due).slice(0, 7)}-01`, 1).slice(0, 7);
  return `${month}-${String(Math.min(payday, daysInMonth(month))).padStart(2, "0")}`;
}
/** 월말 신청을 며칠 전부터 알릴지 */
const PAY_NOTICE = 4;
/** 이번 월말에 교육비를 신청할 사람. 일을 그만두었어도 교육을 마쳤으면 넣는다. */
export const payToApply = (w: Workplace) =>
  w.hires.filter((h) => {
    const due = dueOf(h, "교육비 신청");
    return !h.done["교육비 신청"] && due !== null && addDays(due, -PAY_NOTICE) <= w.today;
  });
export const unpaidHires = (w: Workplace) => w.hires.filter((h) => h.unpaid && !h.unpaid.solvedOn);

export function dueOf(h: Hire, step: OnboardingStep): IsoDate | null {
  if (step === "교육비 신청") {
    const training = trainingOf(h);
    return training && monthEndWorkday(training.to);
  }
  const inTraining = TRAIN_DUE[step];
  if (inTraining === undefined) return h.startsOn && addDays(h.startsOn, START_DUE[step]!);
  const t = trainingOf(h);
  if (!t) return null;
  const day = nthWorkday(t.from, inTraining);
  return day < t.to && inTraining < TRAIN_DAYS ? day : t.to;
}

export const missingPapers = (h: Hire) => PAPERS.filter((p) => !h.papers.includes(p));

export type StepState = { step: OnboardingStep; due: IsoDate | null; done?: IsoDate; late: boolean };
/** late는 오늘까지 했어야 하는데 끝나지 않은 일이다. */
export const stepsOf = (h: Hire, today: IsoDate): StepState[] =>
  ONBOARDING_STEPS.map((step) => {
    const due = dueOf(h, step);
    return { step, due, done: h.done[step], late: !h.left && !h.done[step] && due !== null && due <= today };
  });

/** 다음에 할 일. 날짜가 가까운 것부터 본다. */
export const nextOf = (h: Hire, today: IsoDate): StepState | undefined =>
  stepsOf(h, today).filter((s) => !s.done).sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9"))[0];

/** 지금 어디까지 왔는지 */
export function stageOf(h: Hire, today: IsoDate): { stage: "그만둠" | "근무" | "교육 전" | "교육 중" | "발령 대기" | "날짜 미정"; day?: number } {
  if (h.left) return { stage: "그만둠" };
  if (h.staffId) return { stage: "근무" };
  const t = trainingOf(h);
  if (!t) return { stage: "날짜 미정" };
  if (today < t.from) return { stage: "교육 전" };
  return today <= t.to ? { stage: "교육 중", day: trainingDays(h).filter((d) => d <= today).length } : { stage: "발령 대기" };
}

/** 그만두지 않았고 30일 이야기까지 끝나지 않은 사람 */
export const inProgress = (w: Workplace) => w.hires.filter((h) => !h.left && !h.done["30일째"]);
/** 오늘 챙길 입사 일. 한 사람에 하나씩, 가장 이른 것. 교육비 신청은 payToApply로 한꺼번에 챙긴다. */
export const dueHires = (w: Workplace) =>
  inProgress(w).flatMap((h) => {
    const first = stepsOf(h, w.today).find((s) => s.late && s.step !== "교육비 신청");
    return first ? [{ h, step: first }] : [];
  });
