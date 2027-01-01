import { once, onceEach } from "./cache";
import { confirmedSwaps, openPlaces, planOf, seatAt } from "./seats";
import { plannedMove, wishPlace } from "./transfer";
import type { Applicant, DeptId, Hire, ShiftId, Staff, SwapCase, Workplace } from "./types";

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

/** 근무자가 from에서 to로 옮기고, 비게 된 from에 지원자가 들어간다. 본인이 다른 부서를 희망한 경우에만 toDept가 있다. */
export type Swap = { staff: Staff; from: ShiftId; to: ShiftId; toDept?: DeptId };

/** 자리 조정으로 저장할 값 */
export const swapDraft = (s: Swap) => ({ staffId: s.staff.id, from: s.from, to: s.to, ...(s.toDept ? { fromDept: s.staff.dept, toDept: s.toDept } : {}) });

export const isActive = (c: SwapCase) => c.status !== "거절" && c.status !== "완료";

/** 자리를 잡아 둔 조정. 합격이 정해진 건은 countSeats가 이미 세므로 뺀다. */
export const pendingSwaps = once((w): SwapCase[] => {
  const counted = new Set(confirmedSwaps(w).map((c) => c.id));
  return w.swaps.filter((c) => isActive(c) && !counted.has(c.id));
});

/** 이 지원자를 위해 진행 중인 자리 조정 */
export const activeSwapOf = (applicantId: string, w: Workplace) =>
  w.swaps.find((c) => c.applicantId === applicantId && isActive(c));

/**
 * 지원자의 답을 빈자리와 비교한다. 사람을 탈락시키는 판단이 아니라
 * 지금 자리가 있는지만 알려 준다. 주말 답과 확인이 필요한 답은 여기서 거르지 않는다.
 */
export const matchApplicant = onceEach((applicant: Applicant, workplace: Workplace): Match => {
  const { answers } = applicant;
  if (applicant.outcome) return { status: "결과 정해짐" };
  if (!answers) return { status: "답을 기다리는 중" };

  if (answers.canStartOn && answers.canStartOn > workplace.startBy) {
    return { status: "맞는 자리 없음", reason: "시작일" };
  }
  const possible = answers.shifts.filter((id) => !answers.cannotReach.includes(id));
  if (possible.length === 0) return { status: "맞는 자리 없음", reason: "출근" };

  const others = workplace.swaps.filter((c) => isActive(c) && c.applicantId !== applicant.id);
  // 이 사람 몫으로 잡아 둔 조정이 없으면 모두 같은 빈자리를 본다. 사람 수만큼 다시 세지 않는다.
  const pending = pendingSwaps(workplace);
  const rest = pending.filter((c) => c.applicantId !== applicant.id);
  const open = rest.length === pending.length ? openForAll(workplace) : openShifts(workplace, rest);
  // 지원 부서를 정하지 않았으면 어느 부서든 빈자리가 있으면 된다.
  const depts = workplace.departments.map((d) => d.id).filter((d) => !applicant.dept || d === applicant.dept);
  const direct = possible.filter((id) => depts.some((d) => open.has(`${d} ${id}`)));
  if (direct.length > 0) return { status: "바로 배치 가능", shifts: direct };

  // 이미 정원을 넘긴 자리에서는 한 명이 옮겨도 빈자리가 생기지 않는다.
  const swaps = findSwaps(possible, depts, workplace, open, others)
    .filter((s) => !seatAt(workplace, s.staff, planOf(rest, workplace.hires))?.over);
  if (swaps.length > 0) return { status: "자리 조정 필요", swaps };
  return { status: "맞는 자리 없음", reason: "시간대" };
});

/** 이미 합격한 사람의 자리가 정원을 넘을 때, 대신 옮겨 줄 수 있는 근무자 */
export const swapsForHire = (h: Pick<Hire, "dept" | "shift" | "applicantId">, w: Workplace): Swap[] => {
  const mine = (c: SwapCase) => c.applicantId === h.applicantId;
  return findSwaps([h.shift], [h.dept], w, openShifts(w, pendingSwaps(w).filter((c) => !mine(c))), w.swaps.filter((c) => isActive(c) && !mine(c)));
};
/** 정원을 넘겨 합격했는데 누가 옮길지 아직 정하지 않은 사람. 넘친 수만큼, 늦게 정해진 사람부터 센다. */
export const overHires = once((w): Hire[] => {
  const left = new Map<string, number>();
  return w.hires.filter((h) => h.applicantId && !h.left).toReversed().filter((h) => {
    const key = `${h.dept} ${h.shift}`;
    const n = left.get(key) ?? seatAt(w, h)?.over ?? 0;
    left.set(key, n - 1);
    return n > 0 && !h.overOk;
  });
});

/**
 * 희망을 말한 사람만 찾는다. 희망하지 않은 사람을 옮기자고 하지 않는다.
 * 희망을 먼저 말한 근무자부터 보여 준다. 누구를 옮길지는 관리자가 정한다.
 * 다른 지원자의 자리 조정에 들어간 근무자는 뺀다.
 */
function findSwaps(wanted: ShiftId[], depts: DeptId[], w: Workplace, open: Set<string>, others: SwapCase[]): Swap[] {
  const busy = new Set(others.map((c) => c.staffId));
  return w.staff
    .flatMap((staff) => {
      const goal = wishPlace(staff);
      return goal && !staff.lastDay && !plannedMove(staff) && !busy.has(staff.id) &&
        wanted.includes(staff.shift) && depts.includes(staff.dept) && open.has(`${goal.dept} ${goal.shift}`)
        ? [{ staff, from: staff.shift, to: goal.shift, ...(goal.dept === staff.dept ? {} : { toDept: goal.dept }), saidOn: staff.wish!.saidOn }]
        : [];
    })
    .sort((a, b) => a.saidOn.localeCompare(b.saidOn))
    .map(({ staff, from, to, toDept }) => ({ staff, from, to, ...(toDept ? { toDept } : {}) }));
}

/** 빈자리가 있는 "부서 시간대" */
function openShifts(w: Workplace, reserved: SwapCase[]): Set<string> {
  return new Set(openPlaces(w, planOf(reserved, w.hires)).map((p) => `${p.dept.id} ${p.shift.id}`));
}

const openForAll = once((w) => openShifts(w, pendingSwaps(w)));

/** 답이 없거나 서로 달라 직접 확인할 항목 */
export function unclearItems({ answers, outcome }: Applicant): ("주말" | "시작일")[] {
  if (!answers || outcome) return [];
  return [
    ...(answers.weekend === null ? (["주말"] as const) : []),
    ...(answers.canStartOn === null ? (["시작일"] as const) : []),
  ];
}
