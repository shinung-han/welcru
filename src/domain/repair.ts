import { fitNeeds, offers, withNeeds } from "./department";
import { isDate } from "./dates";
import { writeMessage } from "./messages";
import { isWorking } from "./staff";
import { plannedMove } from "./transfer";
import { trainingOf } from "./onboarding";
import type { Hire, IsoDate, OnboardingStep, Shift, Workplace } from "./types";

const orNull = (d: IsoDate | null) => (d === null || isDate(d) ? d : null);
const orNone = (d?: IsoDate) => (isDate(d) ? d : undefined);
/** 교육과 발령을 나누면서 새로 생긴 일 */
const ADDED: OnboardingStep[] = ["사원증 발급", "교육비 신청", "결격사유 확인", "사원증 전달", "근로계약서 작성"];

/** 교육비를 교육 마지막 날에 "지급"으로 표시하던 때의 기록은 신청을 마친 것으로 본다. */
function renamePay(h: Hire): Hire {
  const { "교육비 지급": paid, ...done } = h.done as Hire["done"] & { "교육비 지급"?: IsoDate };
  return paid ? { ...h, done: { ...done, "교육비 신청": done["교육비 신청"] ?? paid } } : h;
}
/** 지운 부서를 가리키는 기록은 첫 부서로, 지원자의 지원 부서는 미정으로 둔다. */
function repairDepts(w: Workplace): Workplace {
  const ids = new Set(w.departments.map((d) => d.id));
  const first = w.departments[0].id;
  const lost = (d?: string) => d !== undefined && !ids.has(d);
  return {
    ...w,
    shifts: w.shifts.map((s) => (s.needs && Object.keys(s.needs).every((d) => ids.has(d)) ? s : fitNeeds(s, w.departments))),
    staff: w.staff.map((p) => {
      if (!lost(p.dept) && !lost(p.wish?.dept) && !p.transfers?.some((t) => !t.done && lost(t.to.dept))) return p;
      return { ...p, dept: lost(p.dept) ? first : p.dept, wish: lost(p.wish?.dept) ? undefined : p.wish, transfers: p.transfers?.filter((t) => t.done || !lost(t.to.dept)) };
    }),
    swaps: w.swaps.filter((c) => c.status === "완료" || !lost(c.toDept)),
    hires: w.hires.map((h) => (ids.has(h.dept) ? h : { ...h, dept: first })),
    postings: w.postings.map((p) => (p.seats.some((s) => lost(s.dept)) ? { ...p, seats: p.seats.map((s) => (lost(s.dept) ? { ...s, dept: undefined } : s)) } : p)),
    applicants: w.applicants.map((a) => (lost(a.dept) || lost(a.request?.dept)
      ? { ...a, dept: lost(a.dept) ? undefined : a.dept, request: a.request && { ...a.request, dept: lost(a.request.dept) ? undefined : a.request.dept } } : a)),
  };
}

/** 부서가 쓰지 않는 시간대에서 일하는 사람이 있으면, 배치판에서 빠지지 않도록 그 부서에 시간대를 정원 0명으로 더한다. */
function repairShifts(w: Workplace): Workplace {
  const used = new Set([...w.staff.filter((p) => isWorking(p, w.today)), ...w.hires.filter((h) => !h.left), ...w.staff.flatMap((p) => plannedMove(p)?.to ?? [])].map((p) => `${p.dept} ${p.shift}`));
  const missing = (s: Shift) => w.departments.filter((d) => !offers(s, d.id) && used.has(`${d.id} ${s.id}`));
  if (!w.shifts.some((s) => missing(s).length)) return w;
  return { ...w, shifts: w.shifts.map((s) => withNeeds(s, { ...s.needs, ...Object.fromEntries(missing(s).map((d) => [d.id, { weekday: 0, weekend: 0 }])) })) };
}

function repairHire(raw: Hire, today: IsoDate): Hire {
  const h = renamePay(raw);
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
export function repair(raw: Workplace): Workplace {
  const w = repairShifts(repairDepts(raw));
  return {
    ...w,
    staff: w.staff.map((p) => ((p.lastDay && !isDate(p.lastDay)) || (p.joinedOn && !isDate(p.joinedOn)) ? { ...p, lastDay: orNone(p.lastDay), joinedOn: orNone(p.joinedOn) } : p)),
    hires: w.hires.map((h) => repairHire(h, w.today)),
    // 링크로 답하던 때에 준비한 문자는 답장을 받는 문구로 다시 쓴다.
    messages: w.messages.map((m) => {
      const a = !m.sentAt && /아래에서|2분 정도 걸리고/.test(m.text) && w.applicants.find((x) => x.id === m.applicantId);
      return a ? { ...m, text: writeMessage(m.kind, a, w) } : m;
    }),
    interviewTimes: w.interviewTimes.daysOff?.some((d) => !isDate(d.on)) ? { ...w.interviewTimes, daysOff: w.interviewTimes.daysOff.filter((d) => isDate(d.on)) } : w.interviewTimes,
    applicants: w.applicants.map((a) => ({
      ...a,
      ...(a.later && !isDate(a.later.from) ? { later: { ...a.later, from: w.today } } : {}),
      ...(a.outcome?.againOn && !isDate(a.outcome.againOn) ? { outcome: { ...a.outcome, againOn: undefined } } : {}),
    })).map((a) =>
      a.request && (orNull(a.request.startsOn) !== a.request.startsOn || orNone(a.request.trainOn) !== a.request.trainOn)
        ? { ...a, request: { ...a.request, startsOn: orNull(a.request.startsOn), trainOn: orNone(a.request.trainOn) } } : a),
  };
}
