import { placeName } from "./department";
import { shiftName } from "./shift-name";
import type { IsoDate, Staff, Workplace } from "./types";

export const STAFF_STATES = ["재직", "퇴사 예정", "퇴사"] as const;
export type StaffState = (typeof STAFF_STATES)[number];
export const staffState = (p: Staff, today: IsoDate): StaffState => (!p.lastDay ? "재직" : p.lastDay >= today ? "퇴사 예정" : "퇴사");
/** 지금 일하고 있는 사람. 퇴사 예정인 사람도 마지막 날까지는 일한다. */
export const isWorking = (p: Staff, today: IsoDate) => staffState(p, today) !== "퇴사";
export const workingStaff = (w: Pick<Workplace, "staff" | "today">) => w.staff.filter((p) => isWorking(p, w.today));

export const STAFF_SORTS = ["이름순", "최근 입사순", "오래된 입사순", "부서순", "시간대순", "퇴사일순"] as const;
export type StaffSort = (typeof STAFF_SORTS)[number];
export type StaffQuery = { state: StaffState | "모두"; text: string; dept: string; shift: string; sort: StaffSort };
export const STAFF_PAGE = 20;

export function listStaff(w: Workplace, q: StaffQuery): Staff[] {
  const word = q.text.replace(/\s/g, "");
  const number = word.replace(/\D/g, "");
  const rank = (list: { id: string }[], id: string) => list.findIndex((x) => x.id === id);
  const byName = (a: Staff, b: Staff) => a.name.localeCompare(b.name, "ko");
  const order: Record<StaffSort, (a: Staff, b: Staff) => number> = {
    이름순: byName,
    "최근 입사순": (a, b) => (b.joinedOn ?? "").localeCompare(a.joinedOn ?? ""),
    "오래된 입사순": (a, b) => (a.joinedOn ?? "9").localeCompare(b.joinedOn ?? "9"),
    부서순: (a, b) => rank(w.departments, a.dept) - rank(w.departments, b.dept) || rank(w.shifts, a.shift) - rank(w.shifts, b.shift),
    시간대순: (a, b) => rank(w.shifts, a.shift) - rank(w.shifts, b.shift) || rank(w.departments, a.dept) - rank(w.departments, b.dept),
    퇴사일순: (a, b) => (a.lastDay ?? "9").localeCompare(b.lastDay ?? "9"),
  };
  return w.staff
    .filter((p) => (q.state === "모두" || staffState(p, w.today) === q.state) &&
      (!q.dept || p.dept === q.dept) && (!q.shift || p.shift === q.shift) &&
      (!word || p.name.includes(word) || (number.length >= 3 && Boolean(p.phone?.replace(/\D/g, "").includes(number)))))
    .sort((a, b) => order[q.sort](a, b) || byName(a, b));
}

/** 쪽을 넘겨 볼 때의 사람과 쪽 수. 사람이 줄어 없어진 쪽이면 마지막 쪽을 준다. */
export function pageOf<T>(list: T[], page: number, size = STAFF_PAGE) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const now = Math.min(Math.max(1, page), pages);
  return { items: list.slice((now - 1) * size, now * size), page: now, pages };
}

export const wishText = (w: Workplace, p: Staff) => (!p.wish ? "없음" : p.wish.dept ? placeName(w, p.wish.dept, p.wish.shift) : shiftName(w.shifts, p.wish.shift));
