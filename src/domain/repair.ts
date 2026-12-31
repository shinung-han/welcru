import { isDate } from "./dates";
import { writeMessage } from "./messages";
import { trainingOf } from "./onboarding";
import type { Hire, IsoDate, OnboardingStep, Workplace } from "./types";

const orNull = (d: IsoDate | null) => (d === null || isDate(d) ? d : null);
const orNone = (d?: IsoDate) => (isDate(d) ? d : undefined);
/** 교육과 발령을 나누면서 새로 생긴 일 */
const ADDED: OnboardingStep[] = ["사원증 발급", "교육비 지급", "결격사유 확인", "사원증 전달", "근로계약서 작성"];

function repairHire(h: Hire, today: IsoDate): Hire {
  // 이미 일을 시작한 사람은 발령일을 비울 수 없어 오늘로 둔다.
  const next: Hire = {
    ...h, trainOn: orNone(h.trainOn), trainEnd: orNone(h.trainEnd), startsOn: orNull(h.startsOn) ?? (h.staffId ? today : null),
    left: h.left && !isDate(h.left.lastDay) ? { ...h.left, lastDay: today } : h.left,
  };
  // 교육 기간이 없던 때에 이미 일을 시작한 사람은 새로 생긴 일을 끝낸 것으로 본다.
  if (!next.staffId || next.trainOn || !next.startsOn) return next;
  return { ...next, trainOn: trainingOf(next)!.from, done: { ...Object.fromEntries(ADDED.map((s) => [s, next.startsOn])), ...next.done } };
}

/** 저장된 자료를 지금 모양에 맞춘다. 달력에 없는 날짜는 그 날짜만 비우고 나머지 기록은 그대로 둔다. */
export function repair(w: Workplace): Workplace {
  return {
    ...w,
    staff: w.staff.map((p) => (p.lastDay && !isDate(p.lastDay) ? { ...p, lastDay: undefined } : p)),
    hires: w.hires.map((h) => repairHire(h, w.today)),
    // 링크로 답하던 때에 준비한 문자는 답장을 받는 문구로 다시 쓴다.
    messages: w.messages.map((m) => {
      const a = !m.sentAt && /아래에서|2분 정도 걸리고/.test(m.text) && w.applicants.find((x) => x.id === m.applicantId);
      return a ? { ...m, text: writeMessage(m.kind, a, w) } : m;
    }),
    interviewTimes: w.interviewTimes.daysOff ? { ...w.interviewTimes, daysOff: w.interviewTimes.daysOff.filter((d) => isDate(d.on)) } : w.interviewTimes,
    applicants: w.applicants.map((a) => ({
      ...a,
      ...(a.later && !isDate(a.later.from) ? { later: { ...a.later, from: w.today } } : {}),
      ...(a.outcome?.againOn && !isDate(a.outcome.againOn) ? { outcome: { ...a.outcome, againOn: undefined } } : {}),
    })).map((a) =>
      a.request && (orNull(a.request.startsOn) !== a.request.startsOn || orNone(a.request.trainOn) !== a.request.trainOn)
        ? { ...a, request: { ...a.request, startsOn: orNull(a.request.startsOn), trainOn: orNone(a.request.trainOn) } } : a),
  };
}
