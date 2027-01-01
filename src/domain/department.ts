import type { Applicant, Department, DeptId, Need, PostingSeat, Shift, Workplace } from "./types";
import { shiftName, shiftNames, shiftsWithHours } from "./shift-name";
import { sortShifts } from "./shift-time";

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

/** 그 부서가 쓰는 시간대인지 */
export const offers = (shift: Shift, dept: DeptId) => !shift.needs || dept in shift.needs;
/** 시각을 그 부서의 것으로 바꾼 시간대. 부서를 모르면 그대로 둔다. */
export const timesOf = (w: Pick<Workplace, "shifts">, dept?: DeptId): Shift[] =>
  dept === undefined ? w.shifts : w.shifts.map(({ hours, ...s }) => ({ ...s, ...hours?.[dept] }));
/** 그 부서가 쓰는 시간대만, 그 부서의 시각으로. 부서를 모르면 모든 시간대다. */
export const shiftsOf = (w: Pick<Workplace, "shifts">, dept?: DeptId): Shift[] =>
  dept === undefined ? w.shifts : sortShifts(timesOf(w, dept).filter((s) => offers(s, dept)));

/** "E(14시~23시)"를 그 부서의 시각으로 적는다. */
export const hoursOf = (w: Pick<Workplace, "shifts">, dept: DeptId | undefined, ids: string[]) => shiftsWithHours(timesOf(w, dept), ids);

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
  const has = (id: string) => departments.some((d) => d.id === id);
  const old = shift.needs ?? { [first]: { weekday: shift.weekdayNeed, weekend: shift.weekendNeed } };
  const needs = Object.fromEntries(Object.entries(old).filter(([id]) => has(id)));
  for (const [id, x] of Object.entries(old)) {
    const now = needs[first] ?? ZERO;
    if (!has(id)) needs[first] = { weekday: now.weekday + x.weekday, weekend: now.weekend + x.weekend };
  }
  const hours = Object.entries(shift.hours ?? {}).filter(([id]) => has(id));
  const next = { ...shift, hours: Object.fromEntries(hours) };
  if (!hours.length) delete (next as Shift).hours;
  return withNeeds(next, needs);
}
