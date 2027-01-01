import { shiftsOf } from "./department";
import { totalScore } from "./interview";
import { seatAt } from "./seats";
import type { Applicant, Place, Workplace } from "./types";

/** 면접 점수를 적었고 아직 결과를 정하지 않은 사람. 보류한 사람은 다시 견줄 수 있다. */
export const comparable = (a: Applicant) => Boolean(a.review && !a.erased && (!a.outcome || a.outcome.result === "보류"));
/** 이 자리에서 일할 수 있다고 답한 사람. 지원 부서를 정하지 않은 사람은 어느 부서에서든 함께 본다. */
export const canTake = (a: Applicant, place: Place) => Boolean(a.answers?.shifts.includes(place.shift)) && (!a.dept || a.dept === place.dept);

export const COMPARE_SORTS = ["면접 본 순서", "합계 높은 순"] as const;
export type CompareSort = (typeof COMPARE_SORTS)[number];
export function candidatesFor(w: Workplace, place: Place, sort: CompareSort = "면접 본 순서"): Applicant[] {
  const when = (a: Applicant) => `${a.interview?.on}${a.interview?.at}`;
  return w.applicants.filter((a) => comparable(a) && canTake(a, place))
    .sort((a, b) => (sort === "합계 높은 순" && totalScore(b.review!) - totalScore(a.review!)) || when(a).localeCompare(when(b)));
}

export type ComparePlace = Place & { count: number; gap: number };
/** 견줄 사람이 있는 자리. 부서와 시간대 순서대로 준다. */
export const comparePlaces = (w: Workplace): ComparePlace[] =>
  w.departments.flatMap((d) => shiftsOf(w, d.id).map((s) => {
    const place = { dept: d.id, shift: s.id };
    return { ...place, count: candidatesFor(w, place).length, gap: seatAt(w, place)?.gap ?? 0 };
  })).filter((p) => p.count > 0);

/** 처음 보여 줄 자리. 고른 사람이 가장 많이 들어가는 자리, 빈자리가 있는 자리, 견줄 사람이 많은 자리 순서로 찾는다. */
export function firstPlace(w: Workplace, want: Partial<Place> & { ids?: string[] } = {}): ComparePlace | undefined {
  const fits = (p: Place) => w.applicants.filter((a) => want.ids?.includes(a.id) && canTake(a, p)).length;
  const asked = (p: Place) => Number(p.dept === want.dept) + Number(p.shift === want.shift);
  return comparePlaces(w).toSorted((a, b) => asked(b) - asked(a) || fits(b) - fits(a) || Number(b.gap > 0) - Number(a.gap > 0) || b.count - a.count)[0];
}
