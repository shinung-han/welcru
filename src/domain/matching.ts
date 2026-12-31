import { countSeats } from "./seats";
import type { Applicant, ShiftId, Staff, Workplace } from "./types";

export type Match =
  | { status: "바로 배치 가능"; shifts: ShiftId[] }
  | { status: "자리 조정 필요"; swaps: Swap[] }
  | { status: "답을 기다리는 중" }
  | { status: "맞는 자리 없음"; reason: "시작일" | "출근" | "시간대" };

/** 근무자가 from에서 to로 옮기고, 비게 된 from에 지원자가 들어간다. */
export type Swap = { staff: Staff; from: ShiftId; to: ShiftId };

/**
 * 지원자의 답을 빈자리와 비교한다. 사람을 탈락시키는 판단이 아니라
 * 지금 자리가 있는지만 알려 준다. 주말 답과 확인이 필요한 답은 여기서 거르지 않는다.
 */
export function matchApplicant(applicant: Applicant, workplace: Workplace): Match {
  const { answers } = applicant;
  if (!answers) return { status: "답을 기다리는 중" };

  if (answers.canStartOn && answers.canStartOn > workplace.startBy) {
    return { status: "맞는 자리 없음", reason: "시작일" };
  }
  const possible = answers.shifts.filter((id) => !answers.cannotReach.includes(id));
  if (possible.length === 0) return { status: "맞는 자리 없음", reason: "출근" };

  const open = openShifts(workplace);
  const direct = possible.filter((id) => open.has(id));
  if (direct.length > 0) return { status: "바로 배치 가능", shifts: direct };

  const swaps = findSwaps(possible, workplace);
  if (swaps.length > 0) return { status: "자리 조정 필요", swaps };
  return { status: "맞는 자리 없음", reason: "시간대" };
}

/** 희망을 먼저 말한 근무자부터 보여 준다. 누구를 옮길지는 관리자가 정한다. */
export function findSwaps(wanted: ShiftId[], workplace: Workplace): Swap[] {
  const open = openShifts(workplace);
  return workplace.staff
    .flatMap((staff) =>
      staff.wish && !staff.lastDay && wanted.includes(staff.shift) && open.has(staff.wish.shift)
        ? [{ staff, from: staff.shift, to: staff.wish.shift, saidOn: staff.wish.saidOn }]
        : [],
    )
    .sort((a, b) => a.saidOn.localeCompare(b.saidOn))
    .map(({ staff, from, to }) => ({ staff, from, to }));
}

function openShifts(workplace: Workplace): Set<ShiftId> {
  return new Set(countSeats(workplace).filter((s) => s.gap > 0).map((s) => s.shift.id));
}
