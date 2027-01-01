import { hoursOf } from "@/domain/department";
import { formatDay } from "@/domain/dates";
import { shiftNames } from "@/domain/shift-name";
import type { Applicant, Workplace } from "@/domain/types";

const Unclear = () => <span className="text-signal">직접 확인이 필요합니다</span>;

/** 문자나 통화로 들은 근무 조건 */
export function answerFacts({ answers: x, dept }: Applicant, w: Workplace) {
  if (!x) return [];
  return [
    { label: "시간대", value: hoursOf(w, dept, x.shifts) },
    { label: "주말", value: x.weekend ?? <Unclear /> },
    { label: "출근", value: x.cannotReach.length ? `${shiftNames(w.shifts, x.cannotReach)} 시작 시각은 어려움` : "고른 시간에 올 수 있음" },
    { label: "시작 가능일", value: x.canStartOn ? (x.canStartOn <= w.today ? "바로 가능" : formatDay(x.canStartOn)) : <Unclear /> },
    { label: "경험", value: x.experience ?? "답하지 않음" },
  ];
}
