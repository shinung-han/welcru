import { formatDay } from "./dates";
import { activeSwapOf, matchApplicant, unclearItems, type Match } from "./matching";
import type { Applicant, Workplace } from "./types";

const REASON = {
  시작일: (w: Workplace) => `${formatDay(w.startBy)}까지 시작할 수 없어 이번 자리와 맞지 않습니다.`,
  출근: () => "고른 시간대의 시작 시각까지 오기 어렵다고 답했습니다.",
  시간대: () => "고른 시간대에 빈자리가 없고, 옮기고 싶어 하는 근무자도 없습니다.",
};
export const explainNoSeat = (m: Extract<Match, { status: "맞는 자리 없음" }>, w: Workplace) => REASON[m.reason](w);

/** 지원자 목록의 "다음 할 일" 한 줄. signal은 관리자가 챙길 일이다. */
export function nextStep(a: Applicant, w: Workplace): { text: string; signal: boolean } {
  const swap = activeSwapOf(a.id, w);
  if (swap) {
    const name = w.staff.find((p) => p.id === swap.staffId)?.name ?? "근무자";
    return {
      "묻는 중": { text: `${name} 님 답 기다리기`, signal: false },
      동의: { text: `${name} 님 이동 승인하기`, signal: true },
      "상담 원함": { text: `${name} 님과 통화하기`, signal: true },
      거절: { text: "", signal: false },
      승인: { text: "합격하면 함께 배치", signal: false },
    }[swap.status];
  }
  if (a.waiting) return { text: "자리가 날 때까지 대기", signal: false };
  const m = matchApplicant(a, w);
  const unclear = unclearItems(a);
  if (unclear.length) return { text: `통화로 확인: ${unclear.join(", ")}`, signal: true };
  switch (m.status) {
    case "답을 기다리는 중": return { text: "질문 답 기다리기", signal: false };
    case "자리 조정 필요": return { text: `${m.swaps[0].staff.name} 님에게 묻기`, signal: false };
    case "맞는 자리 없음": return { text: "대기 명단에 두기", signal: false };
    case "바로 배치 가능": return { text: "면접 시간 정하기", signal: false };
  }
}
