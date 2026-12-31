import { addDays } from "./dates";
import { ONBOARDING_STEPS, type Hire, type IsoDate, type OnboardingStep, type Workplace } from "./types";

export const PAPERS = ["등본", "사진", "통장사본"] as const;
export const TALK_STEPS: readonly OnboardingStep[] = ["7일째", "14일째", "30일째"];

/** 시작일에서 며칠 떨어진 날까지 할지. 시작한 날이 1일째다. */
const DUE: Record<OnboardingStep, number> = {
  서류: -5, "고객사 등록": -4, "본사 등록": -3, "업무 교육": 0, "위치 교육": 4, "7일째": 6, "14일째": 13, "30일째": 29,
};
export const dueOf = (h: Hire, step: OnboardingStep): IsoDate | null =>
  h.startsOn && addDays(h.startsOn, DUE[step]);

export const missingPapers = (h: Hire) => PAPERS.filter((p) => !h.papers.includes(p));

export type StepState = { step: OnboardingStep; due: IsoDate | null; done?: IsoDate; late: boolean };
/** late는 오늘까지 했어야 하는데 끝나지 않은 일이다. */
export const stepsOf = (h: Hire, today: IsoDate): StepState[] =>
  ONBOARDING_STEPS.map((step) => {
    const due = dueOf(h, step);
    return { step, due, done: h.done[step], late: !h.left && !h.done[step] && due !== null && due <= today };
  });

export const isStarted = (h: Hire, today: IsoDate) => h.startsOn !== null && h.startsOn <= today;
/** 그만두지 않았고 30일 이야기까지 끝나지 않은 사람 */
export const inProgress = (w: Workplace) => w.hires.filter((h) => !h.left && !h.done["30일째"]);
/** 오늘 챙길 입사 일. 한 사람에 하나씩, 가장 이른 것 */
export const dueHires = (w: Workplace) =>
  inProgress(w).flatMap((h) => {
    const first = stepsOf(h, w.today).find((s) => s.late);
    return first ? [{ h, step: first }] : [];
  });
