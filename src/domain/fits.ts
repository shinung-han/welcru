import { matchApplicant, pendingSwaps } from "./matching";
import { planOf, seatAt } from "./seats";
import { plannedMove, samePlace, wishPlace } from "./transfer";
import type { Applicant, Place, Staff, Workplace } from "./types";

/** 채용이 얼마나 진행되었는지. 사람의 좋고 나쁨이 아니라 다음 연락이 급한 순서로 보여 주려고 쓴다. */
const stage = (a: Applicant) => (a.request ? 4 : a.interview?.attended ? 3 : a.interview ? 2 : 1);

/**
 * 한 빈자리에 바로 들어갈 수 있는 지원자와, 이 자리로 옮기고 싶다고 말한 직원.
 * 지원자 목록의 "바로 배치 가능"과 같은 계산(matchApplicant)을 쓴다.
 */
export function fitsFor(w: Workplace, place: Place): { people: Applicant[]; staff: Staff[]; held: number } {
  const gap = seatAt(w, place)?.gap ?? 0;
  const left = seatAt(w, place, planOf(pendingSwaps(w), w.hires))?.gap ?? 0;
  const people = w.applicants.filter((a) => {
    if (a.request) return a.request.shift === place.shift && (a.request.dept ?? a.dept) === place.dept;
    const m = matchApplicant(a, w);
    return m.status === "바로 배치 가능" && m.shifts.includes(place.shift) && (a.dept ? a.dept === place.dept : left > 0);
  });
  const staff = w.staff.filter((p) => { const to = wishPlace(p); return to && !p.lastDay && !plannedMove(p) && samePlace(to, place); });
  return { people: people.toSorted((a, b) => stage(b) - stage(a)), staff, held: Math.max(0, gap - left) };
}
