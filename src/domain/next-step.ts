import { formatDay } from "./dates";
import { activeSwapOf, matchApplicant, unclearItems, type Match } from "./matching";
import type { Applicant, Workplace } from "./types";

const REASON = {
  시작일: (w: Workplace) => `${formatDay(w.startBy)}까지 시작할 수 없어 이번 자리와 맞지 않습니다.`,
  출근: () => "고른 시간대의 시작 시각까지 오기 어렵다고 답했습니다.",
  시간대: () => "고른 시간대에 빈자리가 없고, 옮기고 싶어 하는 근무자도 없습니다.",
};
export const explainNoSeat = (m: Extract<Match, { status: "맞는 자리 없음" }>, w: Workplace) => REASON[m.reason](w);

type Step = { text: string; signal: boolean };
const todo = (text: string): Step => ({ text, signal: true });
const wait = (text: string): Step => ({ text, signal: false });

/** 지원자 목록의 "다음 할 일" 한 줄. signal은 관리자가 챙길 일이다. */
export function nextStep(a: Applicant, w: Workplace): Step {
  if (a.outcome) {
    const told = ["합격", "보류", "불합격"].includes(a.outcome.result) && a.interview?.attended;
    return told && !a.outcome.notifiedOn ? todo(`${a.outcome.result}, 결과 알리기`) : wait(a.outcome.result);
  }
  if (a.request) return a.request.status === "확인 요청" ? wait("소장 확인 기다리기") : todo("소장이 다시 확인 요청");
  if (a.waiting) return wait("자리가 날 때까지 대기");

  const unclear = unclearItems(a);
  if (unclear.length) return todo(`통화로 확인: ${unclear.join(", ")}`);
  const m = matchApplicant(a, w);
  const swap = activeSwapOf(a.id, w);
  if (swap && swap.status !== "승인") {
    const name = w.staff.find((p) => p.id === swap.staffId)?.name ?? "근무자";
    if (swap.status === "동의") return todo(`${name} 님 이동 승인하기`);
    if (swap.status === "상담 원함") return todo(`${name} 님과 통화하기`);
    return wait(`${name} 님 답 기다리기`);
  }
  if (a.interview?.attended) {
    return m.status === "자리 조정 필요" && !swap ? todo("자리를 맞추고 결정하기") : todo("면접 결과 정하기");
  }
  if (a.interview) {
    const day = `${formatDay(a.interview.on)} 면접`;
    return a.interview.reply === "보내기 전" ? todo(`${day}, 문자 보내기`) : wait(a.interview.reply === "참석" ? day : `${day}, 답 기다리기`);
  }
  switch (m.status) {
    case "답을 기다리는 중": return wait("질문 답 기다리기");
    case "자리 조정 필요": return wait(swap ? "면접 시간 정하기" : `${m.swaps[0].staff.name} 님에게 묻기`);
    case "맞는 자리 없음": return wait("대기 명단에 두기");
    default: return wait("면접 시간 정하기");
  }
}
