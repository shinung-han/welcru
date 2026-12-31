import { addDays, isWeekend } from "./dates";
import { ONBOARDING_STEPS, type Hire, type IsoDate, type OnboardingStep, type Workplace } from "./types";

export const PAPERS = ["등본", "사진", "통장사본"] as const;
export const TALK_STEPS: readonly OnboardingStep[] = ["7일째", "14일째", "30일째"];
/** 교육은 주말을 빼고 5일을 기본으로 한다. 사람마다 날짜를 고칠 수 있다. */
export const TRAIN_DAYS = 5;

/** 합격한 뒤의 세 단계 */
export const PHASES: { name: "교육" | "발령" | "30일"; steps: OnboardingStep[] }[] = [
  { name: "교육", steps: ["위치 교육", "서류", "고객사 등록", "업무 교육", "사원증 발급", "교육비 지급", "결격사유 확인"] },
  { name: "발령", steps: ["사원증 전달", "근로계약서 작성", "본사 등록"] },
  { name: "30일", steps: ["7일째", "14일째", "30일째"] },
];
/** 교육 며칠째까지 할지 */
const TRAIN_DUE: Partial<Record<OnboardingStep, number>> = { "위치 교육": 2, 서류: 2, "고객사 등록": 3, "업무 교육": 5, "사원증 발급": 5, "교육비 지급": 5, "결격사유 확인": 5 };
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
/** 교육이 끝난 다음 평일. 따로 정하지 않았을 때의 발령일이다. 이미 지난 날이면 사람이 정하게 비워 둔다. */
export function defaultStart(trainOn: IsoDate, today: IsoDate, trainEnd?: IsoDate): IsoDate | null {
  const day = nthWorkday(addDays(trainingOf({ trainOn, trainEnd, startsOn: null })!.to, 1), 1);
  return day > today ? day : null;
}

export function dueOf(h: Hire, step: OnboardingStep): IsoDate | null {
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
/** 오늘 챙길 입사 일. 한 사람에 하나씩, 가장 이른 것 */
export const dueHires = (w: Workplace) =>
  inProgress(w).flatMap((h) => {
    const first = stepsOf(h, w.today).find((s) => s.late);
    return first ? [{ h, step: first }] : [];
  });
