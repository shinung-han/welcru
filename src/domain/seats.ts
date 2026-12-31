import { isWeekend } from "./dates";
import type { Hire, IsoDate, Shift, ShiftId, Staff, SwapCase, Workplace } from "./types";

export type Seat = { shift: Shift; filled: number; gap: number };

type People = { shifts: Shift[]; staff: Staff[]; hires: Hire[]; swaps?: SwapCase[] };

/** 합격한 지원자와 함께 옮기기로 정해졌고 아직 시작 전인 자리 조정 */
export const confirmedSwaps = ({ swaps = [], hires }: Pick<People, "swaps" | "hires">) =>
  swaps.filter((c) => c.status === "승인" && hires.some((h) => h.applicantId === c.applicantId && !h.staffId));

/** 배치판을 미리 볼 때 쓰는 가정. 원래 데이터는 바꾸지 않는다. */
export type Plan = {
  moves?: { staffId: string; to: ShiftId }[];
  joins?: ShiftId[];
};

/**
 * 시간대별 평일 빈자리.
 * 채워질 인원 = 현재 인원 - 퇴사 예정 + 입사 예정, 빈자리 = 정원 - 채워질 인원
 * 합격자와 함께 옮기기로 정해진 근무자는 옮긴 자리로 센다.
 */
export function countSeats({ shifts, staff, hires, swaps }: People, plan: Plan = {}): Seat[] {
  const moved = new Map([...confirmedSwaps({ swaps, hires }), ...(plan.moves ?? [])].map((m) => [m.staffId, m.to]));
  const staying = staff
    .filter((p) => !p.lastDay)
    .map((p) => moved.get(p.id) ?? p.shift);
  const filledShifts = [
    ...staying,
    ...hires.filter((h) => !h.staffId).map((h) => h.shift),
    ...(plan.joins ?? []),
  ];
  return shifts.map((shift) => {
    const filled = filledShifts.filter((id) => id === shift.id).length;
    return { shift, filled, gap: Math.max(0, shift.weekdayNeed - filled) };
  });
}

export function totalGap(seats: Seat[]): number {
  return seats.reduce((sum, s) => sum + s.gap, 0);
}

/** 자리 조정이 끝났을 때의 가정 */
export function planOf(swaps: Pick<SwapCase, "staffId" | "from" | "to">[]): Plan {
  return {
    moves: swaps.map((s) => ({ staffId: s.staffId, to: s.to })),
    joins: swaps.map((s) => s.from),
  };
}

/** 근무표에서 그날 그 시간대에 일하는 근무자 */
export function staffOn({ staff, roster }: Workplace, shift: ShiftId, date: IsoDate): Staff[] {
  if (!date.startsWith(roster.month)) return [];
  const day = Number(date.slice(8)) - 1;
  return staff.filter((p) => {
    if (p.lastDay && date > p.lastDay) return false;
    const cell = roster.cells[p.id]?.[day];
    return cell !== undefined && "shift" in cell && cell.shift === shift;
  });
}

/** 근무표 기준 그날 인원과 부족한 인원. 새로 입사할 사람은 평일만 센다. */
export function countDay(w: Workplace, shift: Shift, date: IsoDate): { have: number; gap: number } {
  const weekend = isWeekend(date);
  const joined = weekend
    ? 0
    : w.hires.filter((h) => !h.staffId && h.shift === shift.id && h.startsOn && h.startsOn <= date).length;
  const have = staffOn(w, shift.id, date).length + joined;
  return { have, gap: Math.max(0, (weekend ? shift.weekendNeed : shift.weekdayNeed) - have) };
}

/** 사업장 총원과, 시간대에 나눈 정원의 차이. rest가 양수면 덜 나눴고 음수면 넘친다. */
export function capacityOf({ capacity, shifts }: Pick<Workplace, "capacity" | "shifts">) {
  const split = shifts.reduce((n, s) => n + s.weekdayNeed, 0);
  const total = capacity ?? split;
  return { total, split, rest: total - split };
}
