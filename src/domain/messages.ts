import { addDays, formatClock, formatDay, formatDayFull, formatHours } from "./dates";
import { deptName } from "./department";
import { minutesPer } from "./interview";
import { trainingOf, trainingPayday } from "./onboarding";
import type { Applicant, Message, ShiftId, Workplace } from "./types";

export const PLACE = "1층 안내 데스크";
const shiftOf = (a: Applicant, w: Workplace) => w.shifts.find((s) => a.answers?.shifts.includes(s.id));
/** 문자에 적는 짧은 이름. "한빛 빌딩 시설운영" → "한빛 빌딩" */
export const shortPlace = (name: string) => name.trim().replace(/\s+(시설)?(운영|관리)$/, "");
const place = (w: Workplace) => shortPlace(w.name);

/** 문자 안에 그대로 적는 질문. 지원자는 답장으로 답한다. */
const questions = (w: Workplace) => [
  `1. 일할 수 있는 시간을 모두: ${w.shifts.map((s) => `${s.name}(${formatHours(s)})`).join(", ")}`,
  "2. 주말 근무: 매주, 격주, 평일만 중 하나",
  "3. 고른 시간에 맞춰 출근할 수 있는지",
  "4. 시작할 수 있는 날짜",
  "5. 비슷한 일을 한 기간(처음이어도 괜찮습니다)",
  "6. 이번에 자리가 없으면 6개월 동안 연락처를 두고 다시 연락드려도 되는지",
].join("\n");
const REPLY = "번호와 함께 짧게 답장해 주세요.";

/** 상황에 맞는 문자 초안. 관리자가 읽고 고쳐 자기 휴대폰으로 보낸다. */
export function writeMessage(kind: Message["kind"], a: Applicant, w: Workplace, extra: { shift?: ShiftId } = {}): string {
  const s = w.shifts.find((x) => x.id === extra.shift) ?? shiftOf(a, w);
  const dept = a.dept ? `${deptName(w.departments, a.dept)} ` : "";
  const work = s ? `${dept}${s.name} 근무(${formatHours(s)})` : "근무";
  const when = a.interview ? `${formatDayFull(a.interview.on)} ${formatClock(a.interview.at)}` : "";
  switch (kind) {
    case "면접 시간 제안":
      if (a.interview?.movedFrom) return `${a.name} 님, ${place(w)}입니다. 면접 시간을 ${when}로 바꾸려고 합니다. 장소는 ${PLACE}입니다. 오실 수 있는지 답장 부탁드립니다. 어려우시면 가능한 날짜와 시간을 알려 주세요.`;
      return `${a.name} 님, ${place(w)}입니다. ${when}에 ${work} 면접을 보려고 합니다. 장소는 ${PLACE}이고 ${minutesPer(w)}분 정도 걸립니다. 오실 수 있는지 답장 부탁드립니다. 어려우시면 가능한 날짜와 시간을 알려 주세요.`;
    case "면접 안내":
      if (a.interview?.silentOn) return `${a.name} 님, ${place(w)}입니다. ${when} 면접에 오실 수 있는지 답장을 기다리고 있습니다. 다른 날이 편하시면 가능한 날짜와 시간을 알려 주세요.`;
      if (a.interview?.movedFrom) return `${a.name} 님, ${place(w)}입니다. 말씀하신 대로 면접 시간을 ${when}로 바꾸었습니다. ${PLACE}에서 뵙겠습니다. 다시 바꿔야 하면 답장 주세요.`;
      return `${a.name} 님, ${when}에 ${place(w)} ${PLACE}에서 뵙겠습니다. 면접은 ${minutesPer(w)}분 정도입니다. 오실 수 있는지 답장으로 알려 주세요.`;
    case "답 부탁":
      return `${a.name} 님, ${place(w)}입니다. 지원해 주셔서 감사합니다. 맞는 근무 시간을 찾으려고 여쭤봅니다. ${REPLY}\n${questions(w)}`;
    case "조건 다시 묻기":
      return `${a.name} 님, ${place(w)}입니다. 지난번에 다시 연락드려도 된다고 하셔서 여쭤봅니다. ${work}에 자리가 났습니다. 지금 상황에 맞춰 ${REPLY}\n${questions(w)}`;
    case "통화 부탁":
      return `${a.name} 님, 지원하신 내용 중 한 가지를 여쭤보려고 전화드렸습니다. 편하신 시간을 답해 주시면 다시 전화드리겠습니다.`;
    case "다른 시간대 묻기":
      return "";
    case "결과 안내":
      return writeResult(a, w);
  }
}

function writeResult(a: Applicant, w: Workplace): string {
  const hello = `${a.name} 님, ${place(w)}${a.interview?.attended ? " 면접에 와" : "에 지원해"} 주셔서 감사합니다.`;
  // 서류는 알린 날부터 7일 안에 지운다.
  const until = a.outcome?.againOn && a.outcome.againOn > w.today ? a.outcome.againOn : w.today;
  const drop = `지원 서류는 ${formatDay(addDays(until, 7))}에 파기합니다.`;
  if (a.outcome?.result === "합격") {
    const hire = w.hires.find((h) => h.applicantId === a.id);
    const t = hire && trainingOf(hire);
    const start = !t ? "함께 일하게 되어 기쁩니다. 교육 날짜를 정하려고 하니 가능한 날을 답해 주세요."
      : `함께 일하게 되어 기쁩니다. ${formatDay(t.from)}부터 ${formatDay(t.to)}까지 위치와 업무 교육을 받고${hire.startsOn ? `, ${formatDay(hire.startsOn)}부터 근무합니다` : " 근무를 시작합니다"}. 교육비는 ${formatDay(trainingPayday(hire, w.payday)!)} 급여일에 들어갑니다.`;
    return `${hello} ${start} 등본, 사진, 통장사본은 교육 때 가져와 주세요.`;
  }
  if (a.outcome?.result === "보류") {
    const again = a.keepConsent ? " 맞는 자리가 나면 다시 연락드리겠습니다." : "";
    return `${hello} 이번에는 자리가 먼저 채워졌습니다.${again} ${drop}`;
  }
  return `${hello} 아쉽지만 이번에는 함께하지 못하게 되었습니다. ${drop}`;
}

/** 화면에 보이는 문자 종류의 이름 */
export const messageLabel = (kind: Message["kind"]) => (kind === "답 부탁" ? "조건 질문" : kind);
const ASKS: Message["kind"][] = ["답 부탁", "조건 다시 묻기", "다른 시간대 묻기"];
/** 근무 조건을 묻는 문자를 보냈다고 표시한 적이 있는지 */
export const wasAsked = (w: Workplace, id: string) => w.messages.some((m) => m.applicantId === id && m.sentAt && ASKS.includes(m.kind));
export const waitingFor = (w: Workplace, id: string) => w.messages.filter((m) => m.applicantId === id && !m.sentAt).at(-1);

/** 문자 앱을 번호와 문구가 채워진 채로 여는 주소. 보내는 것은 사람이 문자 앱에서 한다. */
export const smsLink = (phone: string, text: string, android: boolean) =>
  `sms:${phone.replace(/\D/g, "")}${android ? "?" : "&"}body=${encodeURIComponent(text)}`;

export const waitingMessages = (w: Workplace) => w.messages.filter((m) => m.sentAt === null);

/** 결과를 알려야 하는 사람. 면접에 온 사람만 대상이다. */
export const toNotify = (w: Workplace) =>
  w.applicants.filter((a) =>
    a.interview?.attended && a.outcome && !a.outcome.notifiedOn && ["합격", "보류", "불합격"].includes(a.outcome.result));
