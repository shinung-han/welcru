import { addDays, formatClock, formatDay, formatDayFull, formatHours } from "./dates";
import { trainingOf } from "./onboarding";
import type { Applicant, Message, ShiftId, Workplace } from "./types";

export const PLACE = "1층 안내 데스크";
const shiftOf = (a: Applicant, w: Workplace) => w.shifts.find((s) => a.answers?.shifts.includes(s.id));
/** 문자에 적는 짧은 이름. "새솔타워 시설운영" → "새솔타워" */
export const shortPlace = (name: string) => name.trim().replace(/\s+(시설)?(운영|관리)$/, "");
const place = (w: Workplace) => shortPlace(w.name);

/** 상황에 맞는 문자 초안. 보내기 전에 사람이 읽고 고칠 수 있다. */
export function writeMessage(kind: Message["kind"], a: Applicant, w: Workplace, extra: { shift?: ShiftId } = {}): string {
  const s = w.shifts.find((x) => x.id === extra.shift) ?? shiftOf(a, w);
  const work = s ? `${s.name} 근무(${formatHours(s)})` : "근무";
  const when = a.interview ? `${formatDayFull(a.interview.on)} ${formatClock(a.interview.at)}` : "";
  switch (kind) {
    case "면접 시간 제안":
      return `${a.name} 님, ${place(w)} ${work} 면접을 ${when}로 제안드립니다. 가능하신지 아래에서 골라 주세요.`;
    case "면접 안내":
      return `${a.name} 님, ${when}에 ${place(w)} ${PLACE}에서 뵙겠습니다. 면접은 20분 정도입니다. 오실 수 있는지 아래에서 알려 주세요.`;
    case "답 부탁":
      return `${a.name} 님, 지원해 주셔서 감사합니다. 맞는 근무 시간을 찾아 드리려고 5가지만 여쭤봅니다. 2분 정도 걸리고, 전화로 답하셔도 됩니다.`;
    case "조건 다시 묻기":
      return `${a.name} 님, ${place(w)}입니다. 지난번에 다시 연락드려도 된다고 하셔서 여쭤봅니다. ${work}에 자리가 났습니다. 지금도 일할 수 있는 시간을 아래에서 알려 주세요.`;
    case "통화 부탁":
      return `${a.name} 님, 지원하신 내용 중 한 가지를 여쭤보려고 전화드렸습니다. 편하신 시간을 답해 주시면 다시 전화드리겠습니다.`;
    case "다른 시간대 묻기":
      return "";
    case "결과 안내":
      return writeResult(a, w);
  }
}

function writeResult(a: Applicant, w: Workplace): string {
  const hello = `${a.name} 님, ${place(w)} 면접에 와 주셔서 감사합니다.`;
  // 서류는 알린 날부터 7일 안에 지운다.
  const drop = `지원 서류는 ${formatDay(addDays(w.today, 7))}에 파기합니다.`;
  if (a.outcome?.result === "합격") {
    const hire = w.hires.find((h) => h.applicantId === a.id);
    const t = hire && trainingOf(hire);
    const start = !t ? "함께 일하게 되어 기쁩니다. 교육 날짜를 정하려고 하니 가능한 날을 답해 주세요."
      : `함께 일하게 되어 기쁩니다. ${formatDay(t.from)}부터 ${formatDay(t.to)}까지 위치와 업무 교육을 받고${hire.startsOn ? `, ${formatDay(hire.startsOn)}부터 근무합니다` : " 근무를 시작합니다"}. 교육 기간에는 교육비를 드립니다.`;
    return `${hello} ${start} 등본, 사진, 통장사본은 교육 때 가져와 주세요.`;
  }
  if (a.outcome?.result === "보류") {
    const again = a.keepConsent ? " 맞는 자리가 나면 다시 연락드리겠습니다." : "";
    return `${hello} 이번에는 자리가 먼저 채워졌습니다.${again} ${drop}`;
  }
  return `${hello} 아쉽지만 이번에는 함께하지 못하게 되었습니다. ${drop}`;
}

/** 지원자가 문자에서 누르는 화면 */
export function linkOf(m: Message): string | null {
  switch (m.kind) {
    case "면접 시간 제안":
    case "면접 안내": return `/phone/interview/${m.applicantId}`;
    case "답 부탁":
    case "조건 다시 묻기":
    case "다른 시간대 묻기": return `/phone/questions/${m.applicantId}`;
    default: return null;
  }
}

export const waitingMessages = (w: Workplace) => w.messages.filter((m) => m.sentAt === null);

/** 결과를 알려야 하는 사람. 면접에 온 사람만 대상이다. */
export const toNotify = (w: Workplace) =>
  w.applicants.filter((a) =>
    a.interview?.attended && a.outcome && !a.outcome.notifiedOn && ["합격", "보류", "불합격"].includes(a.outcome.result));
