import { isDate } from "./dates";
import type { IsoDate, Workplace } from "./types";

const orNull = (d: IsoDate | null) => (d === null || isDate(d) ? d : null);

/** 저장된 자료에 달력에 없는 날짜가 있으면 그 날짜만 비운다. 나머지 기록은 그대로 둔다. */
export function repairDates(w: Workplace): Workplace {
  return {
    ...w,
    staff: w.staff.map((p) => (p.lastDay && !isDate(p.lastDay) ? { ...p, lastDay: undefined } : p)),
    hires: w.hires.map((h) => ({
      ...h,
      // 이미 일을 시작한 사람은 시작일을 비울 수 없어 오늘로 둔다.
      startsOn: orNull(h.startsOn) ?? (h.staffId ? w.today : null),
      left: h.left && !isDate(h.left.lastDay) ? { ...h.left, lastDay: w.today } : h.left,
    })),
    applicants: w.applicants.map((a) =>
      a.request && orNull(a.request.startsOn) !== a.request.startsOn ? { ...a, request: { ...a.request, startsOn: null } } : a),
  };
}
