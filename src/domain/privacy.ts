import { addDays } from "./dates";
import type { Applicant, IsoDate, Workplace } from "./types";

/** 결과를 알린 뒤 서류를 지울 때까지의 날수 */
export const PURGE_DAYS = 7;
export const KEEP_MONTHS = 6;
export const ERASED_NAME = "지운 지원자";

/** 지원 정보를 지우는 날. 합격자와 아직 결과를 알리지 않은 사람은 없다. */
export function purgeOn(a: Applicant): IsoDate | null {
  if (!a.outcome || a.erased || a.outcome.result === "합격") return null;
  const from = ["보류", "불합격"].includes(a.outcome.result) && a.interview?.attended ? a.outcome.notifiedOn : a.outcome.on;
  // 다시 볼 날을 정한 사람은 그날까지 둔다.
  const until = a.outcome.againOn && from && a.outcome.againOn > from ? a.outcome.againOn : from;
  return until ? addDays(until, PURGE_DAYS) : null;
}

export type KeepRow = { type: "applicant" | "past"; id: string; name: string; what: string; why: string; on: IsoDate; soon: boolean };

/** 지울 날이 정해진 기록을 가까운 날부터 */
export function keepRows(w: Workplace): KeepRow[] {
  const soon = (on: IsoDate) => on <= addDays(w.today, PURGE_DAYS);
  return [
    ...w.applicants.flatMap((a): KeepRow[] => {
      const on = purgeOn(a);
      if (!on) return [];
      return [{
        type: "applicant", id: a.id, name: a.name, on, soon: soon(on),
        what: a.keepConsent ? "지원서와 답" : "모든 지원 정보",
        why: a.keepConsent ? `${a.outcome!.result}, 연락처와 면접 기록은 남김` : `${a.outcome!.result}, 보관에 동의하지 않음`,
      }];
    }),
    ...w.pastRecords.map((p): KeepRow => ({
      type: "past", id: p.id, name: p.name, on: p.keepUntil, soon: soon(p.keepUntil),
      what: "이름, 연락처, 면접 기록", why: `${KEEP_MONTHS}개월 보관에 동의`,
    })),
  ].sort((a, b) => a.on.localeCompare(b.on));
}
