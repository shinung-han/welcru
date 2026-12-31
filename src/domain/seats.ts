import type { Hire, IsoDate, Shift, ShiftId, Staff } from "./types";

export type Seat = { shift: Shift; filled: number; gap: number };

type People = { shifts: Shift[]; staff: Staff[]; hires: Hire[] };

/** 배치판을 미리 볼 때 쓰는 가정. 원래 데이터는 바꾸지 않는다. */
export type Plan = {
  moves?: { staffId: string; to: ShiftId }[];
  joins?: ShiftId[];
};

/**
 * 시간대별 평일 빈자리.
 * 채워질 인원 = 현재 인원 - 퇴사 예정 + 입사 예정, 빈자리 = 정원 - 채워질 인원
 */
export function countSeats({ shifts, staff, hires }: People, plan: Plan = {}): Seat[] {
  const moved = new Map(plan.moves?.map((m) => [m.staffId, m.to]));
  const staying = staff
    .filter((p) => !p.lastDay)
    .map((p) => moved.get(p.id) ?? p.shift);
  const filledShifts = [
    ...staying,
    ...hires.map((h) => h.shift),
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

/** 그날 그 시간대에 소속된 인원. 마지막 근무일과 입사일 당일을 포함한다. */
export function countOn({ staff, hires }: People, shift: ShiftId, date: IsoDate): number {
  return (
    staff.filter((p) => p.shift === shift && (!p.lastDay || date <= p.lastDay)).length +
    hires.filter((h) => h.shift === shift && h.startsOn <= date).length
  );
}
