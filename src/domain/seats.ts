import { isWeekend } from "./dates";
import { needOf, offers, shiftsOf } from "./department";
import { placeAhead, placeOn } from "./transfer";
import type { Department, DeptId, Hire, IsoDate, Shift, ShiftId, Staff, SwapCase, Workplace } from "./types";

/** 부서를 고르면 그 부서가 쓰는 시간대만 그 부서의 시각과 수로 나오고, 아니면 모든 부서를 더한다. */
/** over는 정원보다 많은 인원이다. 다른 자리의 gap과 서로 지우지 않는다. */
export type Seat = { shift: Shift; need: number; filled: number; gap: number; over: number };

type People = { departments: Department[]; shifts: Shift[]; staff: Staff[]; hires: Hire[]; swaps?: SwapCase[] };

/** 합격이 정해져 꼭 옮기게 된 자리 조정. 옮긴 뒤에는 "완료"가 되어 근무자의 자리로 센다. */
export const confirmedSwaps = ({ swaps = [], hires }: Pick<People, "swaps" | "hires">) =>
  swaps.filter((c) => c.status === "승인" && hires.some((h) => h.applicantId === c.applicantId));

/** 배치판을 미리 볼 때 쓰는 가정. 원래 데이터는 바꾸지 않는다. */
export type Plan = {
  moves?: { staffId: string; to: ShiftId; toDept?: DeptId }[];
  /** 새로 들어올 사람. 부서 대신 옮기는 근무자를 주면 그 사람의 부서로 센다. */
  joins?: { shift: ShiftId; dept?: DeptId; staffId?: string }[];
};

/**
 * 시간대별 평일 빈자리. 부서마다 따로 세어 더한다. 한 부서가 넘쳐도 다른 부서의 빈자리는 채워지지 않는다.
 * 채워질 인원 = 현재 인원 - 퇴사 예정 + 입사 예정, 빈자리 = 정원 - 채워질 인원
 * 부서 이동 예정은 옮긴 자리로 센다. 합격자와 함께 옮기기로 정해진 근무자는 옮긴 자리로 센다.
 */
export function countSeats(w: People, plan: Plan = {}, dept?: DeptId): Seat[] {
  return seatsIn(w, headcount(w, plan), dept);
}

const seatsIn = ({ departments, shifts }: People, count: Map<string, number>, dept?: DeptId) =>
  shiftsOf({ shifts }, dept).map((shift) => sumDepts(shift, departments, dept, (d) => ({ need: needOf(shift, d).weekday, have: count.get(`${d} ${shift.id}`) ?? 0 })));

/** "부서 시간대"마다 채워질 인원 */
function headcount({ departments, staff, hires, swaps }: People, plan: Plan): Map<string, number> {
  const moved = new Map([...confirmedSwaps({ swaps, hires }), ...(plan.moves ?? [])].map((m) => [m.staffId, m]));
  const deptOf = new Map(staff.map((p) => [p.id, p.dept]));
  const places = [
    ...staff.filter((p) => !p.lastDay).map((p) => {
      const m = moved.get(p.id);
      return m ? { dept: m.toDept ?? p.dept, shift: m.to } : placeAhead(p);
    }),
    ...hires.filter((h) => !h.staffId).map((h) => ({ dept: h.dept, shift: h.shift })),
    ...(plan.joins ?? []).map((j) => ({ dept: j.dept ?? deptOf.get(j.staffId ?? "") ?? departments[0].id, shift: j.shift })),
  ];
  const count = new Map<string, number>();
  for (const p of places) count.set(`${p.dept} ${p.shift}`, (count.get(`${p.dept} ${p.shift}`) ?? 0) + 1);
  return count;
}

function sumDepts(shift: Shift, departments: Department[], dept: DeptId | undefined, of: (d: DeptId) => { need: number; have: number }): Seat {
  const seat: Seat = { shift, need: 0, filled: 0, gap: 0, over: 0 };
  for (const d of departments) {
    if (dept !== undefined ? d.id !== dept : !offers(shift, d.id)) continue;
    const { need, have } = of(d.id);
    seat.need += need;
    seat.filled += have;
    seat.gap += Math.max(0, need - have);
    seat.over += Math.max(0, have - need);
  }
  return seat;
}

/** 빈자리를 부서와 시간대로 나눈 목록 */
export const openPlaces = (w: People, plan: Plan = {}) => {
  const count = headcount(w, plan);
  return w.departments.flatMap((dept) => seatsIn(w, count, dept.id).filter((s) => s.gap > 0).map((s) => ({ dept, shift: s.shift, gap: s.gap })));
};

export function totalGap(seats: Seat[]): number {
  return seats.reduce((sum, s) => sum + s.gap, 0);
}
/** 여러 시간대를 한 줄로 더한 수 */
export const sumSeats = (seats: Seat[]) => ({ filled: seats.reduce((n, s) => n + s.filled, 0), need: seats.reduce((n, s) => n + s.need, 0), gap: totalGap(seats), over: totalOver(seats) });
export const totalOver = (seats: Seat[]) => seats.reduce((sum, s) => sum + s.over, 0);
/** 부서와 시간대가 만나는 한 자리 */
export const seatAt = (w: People, { dept, shift }: { dept: DeptId; shift: ShiftId }, plan: Plan = {}) => countSeats(w, plan, dept).find((s) => s.shift.id === shift);

/** 자리 조정이 끝났을 때의 가정. 지원자는 옮기는 근무자의 부서로 들어간다. 이미 합격해 세고 있는 사람(hires)은 다시 더하지 않는다. */
export function planOf(swaps: (Pick<SwapCase, "staffId" | "from" | "to" | "toDept"> & { applicantId?: string })[], hires: Hire[] = []): Plan {
  return {
    moves: swaps.map((s) => ({ staffId: s.staffId, to: s.to, toDept: s.toDept })),
    joins: swaps.filter((s) => !hires.some((h) => h.applicantId === s.applicantId)).map((s) => ({ shift: s.from, staffId: s.staffId })),
  };
}

/** 근무표에서 그날 그 시간대에 일하는 근무자 */
export function staffOn({ staff, roster }: Workplace, shift: ShiftId, date: IsoDate, dept?: DeptId): Staff[] {
  if (!date.startsWith(roster.month)) return [];
  const day = Number(date.slice(8)) - 1;
  return staff.filter((p) => {
    if (dept !== undefined && placeOn(p, date).dept !== dept) return false;
    if (p.lastDay && date > p.lastDay) return false;
    const cell = roster.cells[p.id]?.[day];
    return cell !== undefined && "shift" in cell && cell.shift === shift;
  });
}

/** 근무표 기준 그날 인원과 부족한 인원. 새로 입사할 사람은 평일만 센다. */
export function countDay(w: Workplace, shift: Shift, date: IsoDate, dept?: DeptId): { have: number; need: number; gap: number } {
  const weekend = isWeekend(date);
  const { filled, need, gap } = sumDepts(shift, w.departments, dept, (d) => ({
    need: needOf(shift, d)[weekend ? "weekend" : "weekday"],
    have: staffOn(w, shift.id, date, d).length +
      (weekend ? 0 : w.hires.filter((h) => !h.staffId && h.dept === d && h.shift === shift.id && h.startsOn && h.startsOn <= date).length),
  }));
  return { have: filled, need, gap };
}

/** 사업장 총원과, 시간대에 나눈 정원의 차이. rest가 양수면 덜 나눴고 음수면 넘친다. */
export function capacityOf({ capacity, shifts }: Pick<Workplace, "capacity" | "shifts">) {
  const split = shifts.reduce((n, s) => n + s.weekdayNeed, 0);
  const total = capacity ?? split;
  return { total, split, rest: total - split };
}
