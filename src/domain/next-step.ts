import { formatDay } from "./dates";
import { onceEach } from "./cache";
import { activeSwapOf, matchApplicant, unclearItems, type Match } from "./matching";
import { messageLabel, waitingFor, wasAsked } from "./messages";
import type { Applicant, Workplace } from "./types";

const REASON = {
  시작일: (w: Workplace) => `${formatDay(w.startBy)}까지 시작할 수 없어 이번 자리와 맞지 않습니다.`,
  출근: () => "고른 시간대의 시작 시각까지 오기 어렵다고 답했습니다.",
  시간대: () => "고른 시간대에 빈자리가 없고, 옮기고 싶어 하는 근무자도 없습니다.",
};
export const explainNoSeat = (m: Extract<Match, { status: "맞는 자리 없음" }>, w: Workplace) => REASON[m.reason](w);

/** 지원자를 처리하는 방법. 목록과 지원자 화면이 같은 이름을 쓴다. */
export type Mode = "면접" | "답" | "질문" | "문자" | "보류" | "불합격" | "삭제";
export type Action = { label: string; mode: Mode } | { label: string; href: string };
type Step = { text: string; signal: boolean; action?: Action };
const todo = (text: string, action?: Action): Step => ({ text, signal: true, action });
const wait = (text: string, action?: Action): Step => ({ text, signal: false, action });

/** 보류하며 정한 날이 되었는지 */
export const isDueAgain = (a: Applicant, w: Workplace) => a.outcome?.result === "보류" && !a.erased && !!a.outcome.againOn && a.outcome.againOn <= w.today;

/** 지원자 목록의 "다음 할 일" 한 줄과 바로 누를 버튼. signal은 관리자가 챙길 일이다. */
export const nextStep = onceEach((a: Applicant, w: Workplace): Step => {
  const review = { label: "결정", href: `/review/${a.id}` };
  const message = waitingFor(w, a.id);
  if (a.outcome) {
    if (message) return todo(`${a.outcome.result}, 문자 보내기`, { label: "문자 보내기", mode: "문자" });
    const told = ["합격", "보류", "불합격"].includes(a.outcome.result) && a.interview?.attended;
    if (isDueAgain(a, w)) return todo("보류, 다시 볼 날이 됨", { label: "다시 보기", href: `/people/${a.id}` });
    return told && !a.outcome.notifiedOn ? todo(`${a.outcome.result}, 결과 안내`, { label: "결과 안내", href: "/results" }) : wait(`${a.outcome.result}${a.outcome.againOn ? `, ${formatDay(a.outcome.againOn)}에 다시 봄` : ""}`);
  }
  if (a.request) return a.request.status === "확인 요청" ? wait("소장 확인 기다리기", { ...review, label: "의견 보기" }) : todo("소장이 다시 확인 요청", { ...review, label: "확인" });
  if (a.waiting) return wait("자리가 날 때까지 대기");
  if (message) return todo(a.interview?.reply === "보내기 전" ? `${formatDay(a.interview.on)} 면접, 문자 보내기` : `${messageLabel(message.kind)} 문자 보내기`, { label: "문자 보내기", mode: "문자" });

  if (a.later) {
    const again: Action = { label: "일정 잡기", mode: "면접" };
    return a.later.from <= w.today ? todo("면접 일정 다시 잡기", again) : wait(`일정 변경 요청: ${a.later.wish}`, again);
  }
  const unclear = unclearItems(a);
  if (unclear.length) return todo(`통화로 확인: ${unclear.join(", ")}`, { label: "통화", href: `/call/${a.id}` });
  const m = matchApplicant(a, w);
  const swap = activeSwapOf(a.id, w);
  const match = { label: "자리 맞추기", href: `/match/${a.id}` };
  if (swap && swap.status !== "승인") {
    const name = w.staff.find((p) => p.id === swap.staffId)?.name ?? "근무자";
    if (swap.status === "동의") return todo(`${name} 님 이동 승인하기`, { ...match, label: "승인" });
    if (swap.status === "상담 원함") return todo(`${name} 님과 통화하기`, { ...match, label: "내용 보기" });
    return wait(`${name} 님 답 기다리기`, { ...match, label: "답 기록" });
  }
  if (a.interview?.attended) {
    return m.status === "자리 조정 필요" && !swap ? todo("자리를 맞추고 결정하기", match) : todo("면접 결과 정하기", review);
  }
  if (a.interview) {
    const day = `${formatDay(a.interview.on)} 면접`;
    if (a.interview.reply === "참석") return wait(day, { label: "면접 메모", href: `/interview/${a.id}` });
    return a.interview.reply === "보내기 전" ? todo(`${day}, 문자 보내기`, { label: "문자 준비", mode: "답" }) : wait(a.interview.silentOn ? `${day}, 답 없음` : `${day}, 답 기다리기`, { label: "답 기록", mode: "답" });
  }
  const interview: Action = { label: "면접 제안", mode: "면접" };
  switch (m.status) {
    case "답을 기다리는 중":
      return wasAsked(w, a.id) ? wait("답장 기다리기", { label: "답장 기록", href: `/reply/${a.id}` }) : todo("근무 조건 묻기", { label: "질문 문자", mode: "질문" });
    case "자리 조정 필요": return swap ? wait("면접 시간 정하기", interview) : wait(`${m.swaps[0].staff.name} 님에게 묻기`, match);
    case "맞는 자리 없음": return wait("보류하거나 대기 명단에 두기");
    default: return todo("면접 시간 정하기", interview);
  }
});
