import type { IsoDate, Place, Staff, Transfer } from "./types";

/** 등록했지만 아직 이동일이 되지 않은 부서 이동. 한 사람에 하나만 둔다. */
export const plannedMove = (p: Staff): Transfer | undefined => p.transfers?.find((t) => !t.done);
/** 끝난 이동. 최근 것이 앞에 온다. */
export const pastMoves = (p: Staff): Transfer[] => (p.transfers ?? []).filter((t) => t.done).sort((a, b) => b.on.localeCompare(a.on));

/** 예정된 이동까지 반영한 자리. 배치판의 빈자리는 이것으로 센다. */
export const placeAhead = (p: Staff): Place => plannedMove(p)?.to ?? { dept: p.dept, shift: p.shift };

/** 그날의 부서와 시간대. 이동일 전날까지는 옮기기 전 자리다. */
export function placeOn(p: Staff, date: IsoDate): Place {
  const next = plannedMove(p);
  if (next && date >= next.on) return next.to;
  const later = pastMoves(p).filter((t) => t.on > date).at(-1);
  return later?.from ?? { dept: p.dept, shift: p.shift };
}

/** 본인이 희망한 자리. 부서를 말하지 않았으면 지금 부서다. */
export const wishPlace = (p: Staff): Place | null => (p.wish ? { dept: p.wish.dept ?? p.dept, shift: p.wish.shift } : null);
export const samePlace = (a: Place, b: Place) => a.dept === b.dept && a.shift === b.shift;

/** 이동일로 고를 수 없는 이유 */
export function moveDateProblem(p: Staff, on: IsoDate): string {
  if (!on) return "";
  if (p.joinedOn && on < p.joinedOn) return "입사일보다 앞선 날짜입니다.";
  const last = pastMoves(p)[0];
  return last && on < last.on ? "지난번에 옮긴 날보다 앞선 날짜입니다." : "";
}
