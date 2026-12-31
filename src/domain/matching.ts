import { confirmedSwaps, countSeats, planOf } from "./seats";
import type { Applicant, ShiftId, Staff, SwapCase, Workplace } from "./types";

export type Match =
  | { status: "바로 배치 가능"; shifts: ShiftId[] }
  | { status: "자리 조정 필요"; swaps: Swap[] }
  | { status: "답을 기다리는 중" }
  | { status: "맞는 자리 없음"; reason: "시작일" | "출근" | "시간대" }
  | { status: "결과 정해짐" };

export const MATCH_STATUSES = [
  "바로 배치 가능",
  "자리 조정 필요",
  "답을 기다리는 중",
  "맞는 자리 없음",
  "결과 정해짐",
] as const satisfies Match["status"][];

/** 근무자가 from에서 to로 옮기고, 비게 된 from에 지원자가 들어간다. */
export type Swap = { staff: Staff; from: ShiftId; to: ShiftId };

export const isActive = (c: SwapCase) => c.status !== "거절" && c.status !== "완료";

/** 자리를 잡아 둔 조정. 합격이 정해진 건은 countSeats가 이미 세므로 뺀다. */
export function pendingSwaps(w: Workplace): SwapCase[] {
  const counted = new Set(confirmedSwaps(w).map((c) => c.id));
  return w.swaps.filter((c) => isActive(c) && !counted.has(c.id));
}

/** 이 지원자를 위해 진행 중인 자리 조정 */
export const activeSwapOf = (applicantId: string, w: Workplace) =>
  w.swaps.find((c) => c.applicantId === applicantId && isActive(c));

/**
 * 지원자의 답을 빈자리와 비교한다. 사람을 탈락시키는 판단이 아니라
 * 지금 자리가 있는지만 알려 준다. 주말 답과 확인이 필요한 답은 여기서 거르지 않는다.
 */
export function matchApplicant(applicant: Applicant, workplace: Workplace): Match {
  const { answers } = applicant;
  if (applicant.outcome) return { status: "결과 정해짐" };
  if (!answers) return { status: "답을 기다리는 중" };

  if (answers.canStartOn && answers.canStartOn > workplace.startBy) {
    return { status: "맞는 자리 없음", reason: "시작일" };
  }
  const possible = answers.shifts.filter((id) => !answers.cannotReach.includes(id));
  if (possible.length === 0) return { status: "맞는 자리 없음", reason: "출근" };

  const others = workplace.swaps.filter((c) => isActive(c) && c.applicantId !== applicant.id);
  const open = openShifts(workplace, pendingSwaps(workplace).filter((c) => c.applicantId !== applicant.id));
  const direct = possible.filter((id) => open.has(id));
  if (direct.length > 0) return { status: "바로 배치 가능", shifts: direct };

  const swaps = findSwaps(possible, workplace, open, others);
  if (swaps.length > 0) return { status: "자리 조정 필요", swaps };
  return { status: "맞는 자리 없음", reason: "시간대" };
}

/**
 * 희망을 먼저 말한 근무자부터 보여 준다. 누구를 옮길지는 관리자가 정한다.
 * 다른 지원자의 자리 조정에 들어간 근무자는 뺀다.
 */
function findSwaps(wanted: ShiftId[], w: Workplace, open: Set<ShiftId>, others: SwapCase[]): Swap[] {
  const busy = new Set(others.map((c) => c.staffId));
  return w.staff
    .flatMap((staff) =>
      staff.wish && !staff.lastDay && !busy.has(staff.id) &&
      wanted.includes(staff.shift) && open.has(staff.wish.shift)
        ? [{ staff, from: staff.shift, to: staff.wish.shift, saidOn: staff.wish.saidOn }]
        : [],
    )
    .sort((a, b) => a.saidOn.localeCompare(b.saidOn))
    .map(({ staff, from, to }) => ({ staff, from, to }));
}

function openShifts(w: Workplace, reserved: SwapCase[]): Set<ShiftId> {
  return new Set(countSeats(w, planOf(reserved)).filter((s) => s.gap > 0).map((s) => s.shift.id));
}

/** 답이 없거나 서로 달라 직접 확인할 항목 */
export function unclearItems({ answers, outcome }: Applicant): ("주말" | "시작일")[] {
  if (!answers || outcome) return [];
  return [
    ...(answers.weekend === null ? (["주말"] as const) : []),
    ...(answers.canStartOn === null ? (["시작일"] as const) : []),
  ];
}
