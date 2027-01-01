import type { Applicant, Department, DeptId, Need, PostingSeat, Shift, Workplace } from "./types";
import { shiftName, shiftNames } from "./shift-name";

export const deptName = (departments: Department[], id?: DeptId) =>
  id === undefined ? "부서 미정" : departments.find((d) => d.id === id)?.name ?? "지운 부서";
/** "이송 D" */
export const placeName = (w: Pick<Workplace, "departments" | "shifts">, dept: DeptId | undefined, shift: string) =>
  `${dept === undefined ? "" : `${deptName(w.departments, dept)} `}${shiftName(w.shifts, shift)}`;
/** "이송 D, E 가능"처럼 지원 부서와 가능한 시간대를 함께 적는다. 이름만으로는 누구인지 알기 어려운 곳에 쓴다. */
export const wantText = (w: Pick<Workplace, "departments" | "shifts">, a: Pick<Applicant, "dept" | "answers">) =>
  `${deptName(w.departments, a.dept)}${a.answers ? ` ${shiftNames(w.shifts, a.answers.shifts)} 가능` : ""}`;
export const seatsText = (w: Pick<Workplace, "departments" | "shifts">, seats: PostingSeat[]) =>
  seats.map((s) => `${placeName(w, s.dept, s.shift)} ${s.count}명`).join(", ");

const ZERO: Need = { weekday: 0, weekend: 0 };
/** 그 시간대의 정원. 부서를 주지 않으면 모든 부서를 더한 값이다. */
export const needOf = (shift: Shift, dept?: DeptId): Need =>
  dept === undefined ? { weekday: shift.weekdayNeed, weekend: shift.weekendNeed } : shift.needs?.[dept] ?? ZERO;

/** 부서별 정원을 넣고 시간대 정원을 그 합으로 맞춘다. */
export function withNeeds(shift: Shift, needs: Record<DeptId, Need>): Shift {
  const all = Object.values(needs);
  return { ...shift, needs, weekdayNeed: all.reduce((n, x) => n + x.weekday, 0), weekendNeed: all.reduce((n, x) => n + x.weekend, 0) };
}

/** 지금 있는 부서만 남긴다. 부서별 정원이 없거나 지운 부서의 정원은 첫 부서에 둔다. */
export function fitNeeds(shift: Shift, departments: Department[]): Shift {
  const first = departments[0].id;
  const old = shift.needs ?? { [first]: { weekday: shift.weekdayNeed, weekend: shift.weekendNeed } };
  const needs: Record<DeptId, Need> = Object.fromEntries(departments.map((d) => [d.id, old[d.id] ?? ZERO]));
  for (const [id, x] of Object.entries(old)) {
    if (!departments.some((d) => d.id === id)) needs[first] = { weekday: needs[first].weekday + x.weekday, weekend: needs[first].weekend + x.weekend };
  }
  return withNeeds(shift, needs);
}

/** 그 부서에 딸린 것. 하나라도 있으면 지우기 전에 옮길 부서를 골라야 한다. */
export function usesOf(w: Workplace, id: DeptId) {
  const staff = w.staff.filter((p) => p.dept === id).length;
  const others = w.hires.filter((h) => h.dept === id && !h.staffId).length + w.applicants.filter((a) => a.dept === id || a.request?.dept === id).length
    + w.staff.filter((p) => p.dept !== id && (p.wish?.dept === id || p.transfers?.some((t) => !t.done && t.to.dept === id))).length;
  const need = w.shifts.reduce((n, s) => n + needOf(s, id).weekday, 0);
  const weekend = w.shifts.reduce((n, s) => n + needOf(s, id).weekend, 0);
  const posts = w.postings.filter((p) => p.seats.some((s) => s.dept === id)).length;
  return { staff, others, need, any: staff + others + need + weekend + posts > 0 };
}
