import { defaultStart, trainingOf } from "@/domain/onboarding";
import type { ReadRoster } from "@/domain/import-roster";
import { emptyReview, type Slot } from "@/domain/interview";
import { pendingSwaps } from "@/domain/matching";
import { messageLabel, shortPlace, writeMessage } from "@/domain/messages";
import { ERASED_NAME, KEEP_MONTHS, purgeOn } from "@/domain/privacy";
import { addMonths, formatClock, formatDay, isWeekend } from "@/domain/dates";
import { withRo } from "@/domain/josa";
import { countSeats, planOf } from "@/domain/seats";
import { sortShifts } from "@/domain/shift-time";
import type {
  Applicant, Answers, Hire, IsoDate, Message, OnboardingStep, Outcome, Review, RosterCell, ShiftId, Staff, Stamped, SwapCase, Workplace,
} from "@/domain/types";

/** 데이터를 바꾸는 규칙. 모두 새 Workplace를 돌려주고 원래 값은 건드리지 않는다. */
export type Change = (w: Workplace) => Workplace;
/** 언제, 누가 했는지. 화면은 지금 시각과 로그인한 사람을 넘긴다. */
export type Stamp = Pick<Stamped, "at" | "who">;
const chain = (...changes: Change[]): Change => (w) => changes.reduce((x, c) => c(x), w);

const patchApplicant = (id: string, patch: Partial<Applicant>): Change => (w) => ({
  ...w,
  applicants: w.applicants.map((a) => (a.id === id ? { ...a, ...patch } : a)),
});

const addTrail = (id: string, stamp: Stamp, text: string): Change => (w) =>
  patchApplicant(id, { trail: [{ ...stamp, text }, ...(w.applicants.find((a) => a.id === id)?.trail ?? [])] })(w);

/** 조건이 바뀌면 그 지원자의 진행 중인 자리 조정은 근거가 없어져 함께 지운다. */
export const answerQuestions = (id: string, answers: Answers): Change => (w) => ({
  ...patchApplicant(id, { answers, waiting: false })(w),
  swaps: w.swaps.filter((c) => c.applicantId !== id),
});

export const setWaiting = (id: string, waiting: boolean) => patchApplicant(id, { waiting });

/** 여러 명에게 같은 일을 한다. */
export const forEach = <T,>(list: T[], f: (x: T) => Change): Change => chain(...list.map(f));

export const addApplicants = (people: Omit<Applicant, "id" | "answers">[]): Change => (w) => {
  const last = Math.max(0, ...w.applicants.map((a) => Number(a.id.split("-")[1])));
  const added = people.map((p, i) => ({ ...p, id: `applicant-${last + i + 1}`, answers: null }));
  return { ...w, applicants: [...added, ...w.applicants] };
};

export const askToMove = (c: Omit<SwapCase, "id" | "status">): Change => (w) => ({
  ...w,
  swaps: [
    ...w.swaps.filter((s) => s.applicantId !== c.applicantId),
    { ...c, id: `swap-${c.applicantId}-${c.staffId}`, status: "묻는 중" },
  ],
});

/** 근무자가 지금 자리에 있겠다고 하면 이동 희망도 지운다. */
export const answerMove = (id: string, status: "동의" | "상담 원함" | "거절"): Change => (w) => {
  const c = w.swaps.find((s) => s.id === id);
  if (!c || c.status === "승인") return w;
  return {
    ...w,
    swaps: w.swaps.map((s) => (s.id === id ? { ...s, status } : s)),
    staff: w.staff.map((p) => {
      if (p.id !== c.staffId) return p;
      if (status === "거절") return { ...p, wish: undefined };
      return p.wish ? p : { ...p, wish: { shift: c.to, saidOn: w.today } };
    }),
  };
};

/** 본인이 동의한 건만 승인할 수 있다. */
export const approveSwap = (id: string): Change => (w) => ({
  ...w,
  swaps: w.swaps.map((s) => (s.id === id && s.status === "동의" ? { ...s, status: "승인" } : s)),
});
export const cancelSwap = (id: string): Change => (w) => ({
  ...w,
  swaps: w.swaps.filter((s) => s.id !== id),
});

export const setRosterCell = (staffId: string, day: number, cell: RosterCell): Change => (w) => ({
  ...w,
  roster: {
    ...w.roster,
    cells: {
      ...w.roster.cells,
      [staffId]: w.roster.cells[staffId].map((c, i) => (i === day ? cell : c)),
    },
  },
});

export const addPosting = (seats: { shift: ShiftId; count: number }[]): Change => (w) => {
  const month = Number(w.today.slice(5, 7));
  const same = w.postings.filter((p) => p.name.startsWith(`${month}월 추가 모집`)).length;
  const id = `posting-${Math.max(...w.postings.map((p) => Number(p.id.split("-")[1]))) + 1}`;
  const name = `${month}월 추가 모집${same ? ` ${same + 1}` : ""}`;
  return { ...w, postings: [{ id, name, seats, postedOn: w.today }, ...w.postings] };
};
export const setPostingClosed = (id: string, closed: boolean): Change => (w) => ({
  ...w,
  postings: w.postings.map((p) => (p.id === id ? { ...p, closedOn: closed ? w.today : undefined } : p)),
});

/** 올린 근무표로 근무자와 시간대를 바꾼다. 사라진 근무자가 낀 자리 조정은 지운다. */
export const applyRoster = (read: Pick<ReadRoster, "staff" | "cells">): Change => (w) => ({
  ...w,
  staff: read.staff,
  roster: { ...w.roster, cells: read.cells },
  swaps: w.swaps.filter((c) => c.status === "완료" || read.staff.some((p) => p.id === c.staffId && p.shift === c.from)),
});

/** 설정에서 고친 시간대와 근무자를 반영한다. 근거가 사라진 자리 조정은 지운다. */
export const applySettings = (next: Pick<Workplace, "name" | "capacity" | "shifts" | "staff">): Change => (w) => ({
  ...w,
  ...next,
  shifts: sortShifts(next.shifts),
  // 이미 보낸 문자는 그대로 두고, 보내기 전 문자에만 새 이름을 넣는다.
  messages: next.name === w.name ? w.messages
    : w.messages.map((m) => (m.sentAt ? m : { ...m, text: m.text.replaceAll(shortPlace(w.name), shortPlace(next.name)) })),
  swaps: w.swaps.filter((c) =>
    next.staff.some((p) => p.id === c.staffId && !p.lastDay && (c.status === "거절" || c.status === "완료" || p.wish?.shift === c.to)),
  ),
});

/* 문자 */

const messageId = (w: Workplace) => `message-${Math.max(0, ...w.messages.map((m) => Number(m.id.split("-")[1]))) + 1}`;

/** 보내기 전 문자를 만든다. 같은 사람에게 보낼 같은 종류의 문자가 있으면 새로 쓴 것으로 바꾼다. */
export const draftMessage = (applicantId: string, kind: Message["kind"], extra: { shift?: ShiftId; text?: string } = {}): Change => (w) => {
  const a = w.applicants.find((x) => x.id === applicantId);
  if (!a) return w;
  const rest = w.messages.filter((m) => m.sentAt || m.applicantId !== applicantId || m.kind !== kind);
  const text = extra.text ?? writeMessage(kind, a, w, extra);
  return { ...w, messages: [...rest, { id: messageId(w), kind, applicantId, name: a.name, text, sentAt: null }] };
};
export const editMessage = (id: string, text: string): Change => (w) => ({
  ...w,
  messages: w.messages.map((m) => (m.id === id && !m.sentAt ? { ...m, text } : m)),
});
export const dropMessage = (id: string): Change => (w) => ({ ...w, messages: w.messages.filter((m) => m.id !== id || m.sentAt) });

/** 관리자가 자기 휴대폰으로 보낸 문자를 보냈다고 표시한다. 앱은 문자를 보내지 않는다. */
export const sendMessages = (ids: string[], stamp: Stamp): Change => (w) => {
  const going = w.messages.filter((m) => ids.includes(m.id) && !m.sentAt);
  return {
    ...w,
    messages: w.messages.map((m) => (going.includes(m) ? { ...m, sentAt: stamp.at } : m)),
    applicants: w.applicants.map((a) => {
      const mine = going.filter((m) => m.applicantId === a.id);
      if (!mine.length) return a;
      const asksInterview = mine.some((m) => m.kind.startsWith("면접"));
      const tellsResult = mine.some((m) => m.kind === "결과 안내");
      return {
        ...a,
        ...(asksInterview && a.interview?.reply === "보내기 전" ? { interview: { ...a.interview, reply: "기다림" as const } } : {}),
        ...(tellsResult && a.outcome ? { outcome: { ...a.outcome, notifiedOn: w.today } } : {}),
        trail: [...mine.map((m) => ({ ...stamp, text: `문자 보냄: ${messageLabel(m.kind)}` })), ...(a.trail ?? [])],
      };
    }),
  };
};

/** 보내기 직전에 고친 문구까지 담아 보냈다고 표시한다. */
export const markSent = (id: string, text: string, stamp: Stamp): Change => chain(editMessage(id, text.trim()), sendMessages([id], stamp));

/** 문자로 받은 답을 관리자가 확인해 적는다. */
export const saveReply = (id: string, answers: Answers, keepConsent: boolean | undefined, reply: string, stamp: Stamp): Change => chain(
  answerQuestions(id, answers),
  patchApplicant(id, { keepConsent }),
  dropPending(id, "답 부탁"),
  addTrail(id, stamp, reply.trim() ? `문자로 받은 답: ${reply.trim()}` : "근무 조건을 적음"),
);

/* 면접 */

const slotText = (s: string) => { const [on, at] = s.split(" "); return `${formatDay(on)} ${formatClock(at)}`; };
/** 일정을 미뤘다가 다시 제안하면 전에 잡았던 시간을 함께 남긴다. */
export const proposeInterview = (id: string, slot: Slot): Change => (w) => {
  const movedFrom = w.applicants.find((x) => x.id === id)?.later?.before;
  return chain(
    patchApplicant(id, { interview: { ...slot, reply: "보내기 전", ...(movedFrom ? { movedFrom } : {}) }, later: undefined }),
    draftMessage(id, "면접 시간 제안"),
  )(w);
};
export const answerInterview = (id: string, answer: "참석" | "지원 취소" | "답 없음", stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.interview || a.interview.attended !== undefined) return w;
  if (answer === "지원 취소") return chain(settle(id, { result: "지원 취소", reason: "본인이 취소함" }, stamp), dropPending(id))(w);
  if (answer === "답 없음") {
    return chain(patchApplicant(id, { interview: { ...a.interview, reply: "기다림", silentOn: w.today } }), addTrail(id, stamp, "면접 문자에 답이 없음"), dropPending(id, "면접"), draftMessage(id, "면접 안내"))(w);
  }
  return chain(patchApplicant(id, { interview: { ...a.interview, reply: "참석", silentOn: undefined }, outcome: undefined }), dropPending(id, "면접"), addTrail(id, stamp, "면접에 온다고 답함"))(w);
};
/** 면접 일정을 바꾸고 바뀐 일정의 문자를 준비한다. agreed는 지원자와 이미 정한 시간이라는 뜻이다. */
export const moveInterview = (id: string, slot: Slot, agreed: boolean, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.interview || a.interview.attended !== undefined) return w;
  const before = `${a.interview.on} ${a.interview.at}`;
  // 아직 알리지 않은 시간은 지원자가 모르므로 "바뀐 일정"으로 쓰지 않는다.
  const movedFrom = a.interview.reply === "보내기 전" ? a.interview.movedFrom : before;
  return chain(
    patchApplicant(id, { interview: { ...slot, reply: agreed ? "참석" : "보내기 전", ...(movedFrom ? { movedFrom } : {}) }, outcome: undefined }),
    dropPending(id, "면접"),
    draftMessage(id, agreed ? "면접 안내" : "면접 시간 제안"),
    addTrail(id, stamp, `면접 일정을 바꿈: ${slotText(before)}에서 ${withRo(slotText(`${slot.on} ${slot.at}`))}`),
  )(w);
};
/** 새 날짜를 아직 정하지 못했다. 잡아 둔 시간은 비우고, from이 되면 할 일에 다시 올린다. */
export const postponeInterview = (id: string, later: { from: IsoDate; wish: string }, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a || a.outcome || a.interview?.attended !== undefined) return w;
  const before = a.interview ? `${a.interview.on} ${a.interview.at}` : a.later?.before;
  return chain(
    patchApplicant(id, { interview: undefined, later: { ...later, ...(before ? { before } : {}) } }),
    dropPending(id, "면접"),
    addTrail(id, stamp, `면접 일정 변경 요청: ${later.wish}${a.interview ? `. 원래 일정은 ${slotText(before!)}` : ""}. ${formatDay(later.from)}에 다시 연락`),
  )(w);
};
const dropPending = (applicantId: string, kind = ""): Change => (w) => ({ ...w, messages: w.messages.filter((m) => m.sentAt || m.applicantId !== applicantId || !m.kind.startsWith(kind)) });

export const setAttended = (id: string, attended: boolean, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.interview) return w;
  const next = chain(patchApplicant(id, { interview: { ...a.interview, attended }, outcome: undefined }), addTrail(id, stamp, attended ? "면접에 참석함" : "면접에 오지 않음"))(w);
  return attended ? next : settle(id, { result: "불참", reason: "면접에 오지 않음" }, stamp)(next);
};
export const saveReview = (id: string, review: Pick<Review, "memo" | "scores">, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a) return w;
  const interview = a.interview ? { ...a.interview, attended: true } : undefined;
  return chain(
    patchApplicant(id, { interview, review: { ...emptyReview(stamp.who, w.today), ...review } }),
    addTrail(id, stamp, a.review ? "면접 메모를 고침" : "면접 메모 작성"),
  )(w);
};

/** 통화로 확인한 답과 메모를 남긴다. */
export const saveCall = (id: string, patch: Partial<Answers>, memo: string, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a) return w;
  return chain(
    a.answers ? patchApplicant(id, { answers: { ...a.answers, ...patch } }) : (x) => x,
    addTrail(id, stamp, memo.trim() ? `통화로 확인: ${memo.trim()}` : "통화로 확인"),
  )(w);
};

/* 결정 */

const settle = (id: string, o: Pick<Outcome, "result" | "reason" | "againOn">, stamp: Stamp): Change => (w) => {
  const next = chain(
    patchApplicant(id, { outcome: { ...o, by: stamp.who, on: w.today }, request: undefined, waiting: false, later: undefined }),
    addTrail(id, stamp, `${o.result}: ${o.reason}${o.againOn ? `. ${formatDay(o.againOn)}에 다시 봄` : ""}`),
  )(w);
  // 합격하지 않은 사람 때문에 잡아 둔 근무자와 자리를 풀어 준다.
  return o.result === "합격" ? next : { ...next, swaps: next.swaps.filter((c) => c.applicantId !== id || c.status === "완료") };
};

export const askDirector = (id: string, r: { shift: ShiftId; trainOn?: IsoDate; startsOn: IsoDate | null; reason: string }, stamp: Stamp): Change => chain(
  patchApplicant(id, { request: { ...r, status: "확인 요청" } }),
  addTrail(id, stamp, `확인 요청: 합격. ${r.reason}`),
);
export const askRecheck = (id: string, note: string, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  return a?.request ? chain(patchApplicant(id, { request: { ...a.request, status: "다시 확인" } }), addTrail(id, stamp, `다시 확인 요청: ${note}`))(w) : w;
};
export const cancelRequest = (id: string, stamp: Stamp): Change => chain(patchApplicant(id, { request: undefined }), addTrail(id, stamp, "확인 요청을 거둠"));

/** 합격을 정하고 입사 준비를 시작한다. */
export const accept = (id: string, r: { shift: ShiftId; trainOn?: IsoDate; startsOn: IsoDate | null; reason: string }, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a) return w;
  const hire: Hire = { id: `hire-${id}`, name: a.name, shift: r.shift, trainOn: r.trainOn, startsOn: r.startsOn, applicantId: id, done: {}, papers: [], talks: [] };
  const next = settle(id, { result: "합격", reason: r.reason }, stamp)(w);
  return { ...next, hires: [...next.hires.filter((h) => h.id !== hire.id), hire] };
};
export const decline = (id: string, result: "보류" | "불합격", reason: string, stamp: Stamp, againOn?: IsoDate) => chain(settle(id, { result, reason, ...(againOn ? { againOn } : {}) }, stamp), dropPending(id));
/** 정한 결과를 거두고 다시 검토한다. 면접을 보지 않은 사람은 약속도 비운다. 합격은 입사 준비에서 다룬다. */
export const reopen = (id: string, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.outcome || a.erased || a.outcome.result === "합격" || a.outcome.result === "입사 포기") return w;
  return chain(
    patchApplicant(id, { outcome: undefined, interview: a.interview?.attended ? a.interview : undefined }),
    dropPending(id), addTrail(id, stamp, `${a.outcome.result} 결정을 거두고 다시 검토함`),
  )(w);
};

/** 그 시간대에 받을 자리가 있는지. 이 지원자를 위해 잡아 둔 자리 조정도 센다. */
export function hasSeat(w: Workplace, applicantId: string, shift: ShiftId): boolean {
  const pending = pendingSwaps(w);
  if (pending.some((c) => c.applicantId === applicantId && c.from === shift && c.status === "승인")) return true;
  return (countSeats(w, planOf(pending.filter((c) => c.applicantId !== applicantId))).find((s) => s.shift.id === shift)?.gap ?? 0) > 0;
}

/* 입사와 30일 */

const patchHire = (id: string, patch: (h: Hire) => Partial<Hire>): Change => (w) => ({
  ...w, hires: w.hires.map((h) => (h.id === id ? { ...h, ...patch(h) } : h)),
});
/** 교육 날짜를 정한다. 발령일이 비었거나 교육과 겹치면 교육 다음 평일로 잡는다. */
export const setTraining = (id: string, trainOn: IsoDate, trainEnd?: IsoDate): Change => (w) =>
  patchHire(id, (h) => {
    const to = trainingOf({ trainOn, trainEnd, startsOn: null })!.to;
    const keep = h.staffId || (h.startsOn && h.startsOn > to);
    return { trainOn, trainEnd, startsOn: keep ? h.startsOn : defaultStart(trainOn, w.today, trainEnd) ?? h.startsOn };
  })(w);

/**
 * 발령일을 정하거나 고친다. 지난 날짜도 된다.
 * 오늘이거나 지났으면 근무자 명단에 넣고, 일하던 사람을 앞날로 미루면 명단에서 뺀다.
 */
export const setStartDate = (id: string, startsOn: IsoDate): Change => (w) => {
  const h = w.hires.find((x) => x.id === id);
  if (!h || h.left) return w;
  const next = patchHire(id, () => ({ startsOn }))(w);
  if (!h.staffId) return startHires(next);
  return startsOn > w.today ? undoStart(h)(next) : { ...next, roster: { ...next.roster, cells: moveStart(next, h, startsOn) } };
};
const dateOfCell = (w: Workplace, i: number) => `${w.roster.month}-${String(i + 1).padStart(2, "0")}`;
/** 발령일이 바뀐 만큼만 근무표를 고친다. 그 밖의 날에 직접 고친 근무는 그대로 둔다. */
function moveStart(w: Workplace, h: Hire, to: IsoDate) {
  const row = w.roster.cells[h.staffId!];
  if (!row) return w.roster.cells;
  const from = h.startsOn ?? to;
  return { ...w.roster.cells, [h.staffId!]: row.map((c, i): RosterCell => {
    const date = dateOfCell(w, i);
    if (date < to) return date >= from ? { off: true } : c;
    return date < from && !isWeekend(date) ? { shift: h.shift } : c;
  }) };
}
/** 일을 시작한 것을 거둔다. 함께 옮긴 근무자도 원래 시간대로 돌린다. */
const undoStart = (h: Hire): Change => (w) => {
  const swap = h.applicantId ? w.swaps.find((c) => c.status === "완료" && c.applicantId === h.applicantId) : undefined;
  const cells = { ...w.roster.cells };
  delete cells[h.staffId!];
  if (swap && cells[swap.staffId]) {
    cells[swap.staffId] = cells[swap.staffId].map((c, i) => (h.startsOn && dateOfCell(w, i) >= h.startsOn && "shift" in c && c.shift === swap.to ? { ...c, shift: swap.from } : c));
  }
  return {
    ...patchHire(h.id, () => ({ staffId: undefined }))(w),
    staff: w.staff.filter((p) => p.id !== h.staffId).map((p) => (p.id === swap?.staffId ? { ...p, shift: swap.from } : p)),
    roster: { ...w.roster, cells },
    swaps: w.swaps.map((c) => (c.id === swap?.id ? { ...c, status: "승인" } : c)),
  };
};
export const setPapers = (id: string, papers: string[]): Change => (w) =>
  patchHire(id, (h) => ({ papers, done: { ...h.done, 서류: papers.length === 3 ? h.done.서류 ?? w.today : undefined } }))(w);
export const setStep = (id: string, step: OnboardingStep, done: boolean): Change => (w) =>
  patchHire(id, (h) => ({ done: { ...h.done, [step]: done ? w.today : undefined } }))(w);

/** 7일, 14일, 30일째 이야기. 옮기고 싶다는 답은 배치판의 희망으로도 남긴다. */
export const saveTalk = (id: string, talk: Omit<Hire["talks"][number], "on">, wish?: ShiftId): Change => (w) => {
  const h = w.hires.find((x) => x.id === id);
  if (!h) return w;
  const next = patchHire(id, () => ({
    done: { ...h.done, [talk.step]: w.today },
    talks: [...h.talks.filter((t) => t.step !== talk.step), { ...talk, on: w.today }],
  }))(w);
  return !h.staffId ? next : {
    ...next,
    staff: next.staff.map((p) => (p.id !== h.staffId ? p : talk.plan === "옮기고 싶음" && wish ? { ...p, wish: { shift: wish, saidOn: w.today } } : p)),
  };
};
export const leaveJob = (id: string, lastDay: IsoDate, reason: string): Change => (w) => {
  const h = w.hires.find((x) => x.id === id);
  if (!h?.staffId) return w;
  return {
    ...patchHire(id, () => ({ left: { lastDay, reason } }))(w),
    staff: w.staff.map((p) => (p.id === h.staffId ? { ...p, lastDay, wish: undefined } : p)),
  };
};
/** 합격했지만 일을 시작하지 않기로 했다. 함께 옮기려던 근무자도 그대로 남는다. */
export const giveUpJoining = (hireId: string, reason: string, stamp: Stamp): Change => (w) => {
  const h = w.hires.find((x) => x.id === hireId);
  if (!h || h.staffId) return w;
  const next = { ...w, hires: w.hires.filter((x) => x.id !== hireId) };
  return h.applicantId ? settle(h.applicantId, { result: "입사 포기", reason }, stamp)(next) : next;
};

/** 발령일이 된 사람을 근무자로 옮긴다. 함께 옮기기로 한 근무자도 이때 시간대를 바꾼다. */
export const startHires: Change = (w) =>
  w.hires.filter((h) => !h.staffId && h.startsOn && h.startsOn <= w.today).reduce((x, h): Workplace => {
    const id = `staff-${Math.max(...x.staff.map((p) => Number(p.id.split("-")[1]) || 0)) + 1}`;
    const from = h.startsOn!;
    const cellsFrom = (row: RosterCell[], shift: ShiftId) => row.map((c, i): RosterCell => {
      const date = `${x.roster.month}-${String(i + 1).padStart(2, "0")}`;
      return date >= from && !isWeekend(date) ? { shift } : c;
    });
    const empty: RosterCell[] = Array.from({ length: Object.values(x.roster.cells)[0]?.length ?? 31 }, () => ({ off: true }));
    const swap = x.swaps.find((c) => c.status === "승인" && c.applicantId === h.applicantId);
    const person: Staff = { id, name: h.name, shift: h.shift, weekend: "없음" };
    const cells = { ...x.roster.cells, [id]: cellsFrom(empty, h.shift) };
    if (swap && cells[swap.staffId]) cells[swap.staffId] = cellsFrom(cells[swap.staffId], swap.to);
    return {
      ...x,
      staff: [...x.staff.map((p) => (p.id === swap?.staffId ? { ...p, shift: swap.to, wish: undefined } : p)), person],
      roster: { ...x.roster, cells },
      hires: x.hires.map((y) => (y.id === h.id ? { ...y, staffId: id, trainOn: y.trainOn ?? trainingOf(y)?.from } : y)),
      swaps: x.swaps.map((c) => (c.id === swap?.id ? { ...c, status: "완료" } : c)),
    };
  }, w);

/** 보류했던 사람에게 다시 연락한다. 상황이 바뀌었을 수 있어 답을 비우고 처음부터 묻는다. */
export const askAgain = (pastId: string, shift: ShiftId): Change => (w) => {
  const past = w.pastRecords.find((p) => p.id === pastId);
  const posting = w.postings.find((p) => !p.closedOn) ?? w.postings[0];
  if (!past || w.applicants.some((a) => a.pastId === pastId && !a.outcome)) return w;
  const next = addApplicants([{ postingId: posting.id, name: past.name, phone: past.phone, note: "지난 지원자에게 다시 연락", pastId }])(w);
  return draftMessage(next.applicants[0].id, "조건 다시 묻기", { shift })(next);
};

/* 개인정보 */

/** 지원 정보를 지운다. 동의한 사람만 이름, 연락처, 면접 기록을 남긴다. 기록과 되돌리기에서도 지운다. */
export const eraseApplicant = (id: string): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.outcome || a.erased) return w;
  const kept = a.keepConsent && a.outcome.result !== "합격" ? [{
    id: `past-${id}`, name: a.name, phone: a.phone, appliedOn: w.postings.find((p) => p.id === a.postingId)?.postedOn ?? a.outcome.on,
    result: a.outcome.result, reason: a.outcome.reason, keepUntil: addMonths(a.outcome.on, KEEP_MONTHS), shifts: a.answers?.shifts,
  }] : [];
  const stub: Applicant = {
    id, postingId: a.postingId, name: ERASED_NAME, phone: "", note: "", answers: null, erased: { confirmed: a.answers !== null },
    interview: a.interview && { on: a.interview.on, at: a.interview.at, reply: a.interview.reply, attended: a.interview.attended },
    outcome: { result: a.outcome.result, reason: "", by: a.outcome.by, on: a.outcome.on, notifiedOn: a.outcome.notifiedOn },
  };
  return scrub({
    ...w,
    applicants: w.applicants.map((x) => (x.id === id ? stub : x)),
    messages: w.messages.filter((m) => m.applicantId !== id),
    pastRecords: [...w.pastRecords, ...kept],
  }, a.name, id);
};
export const erasePast = (id: string): Change => (w) => {
  const p = w.pastRecords.find((x) => x.id === id);
  return p ? scrub({ ...w, pastRecords: w.pastRecords.filter((x) => x.id !== id) }, p.name, id) : w;
};
/** 변경 기록에 남은 이름과, 되돌리면 되살아날 전후 값을 지운다. */
function scrub(w: Workplace, name: string, id: string): Workplace {
  return {
    ...w,
    log: w.log.map((e) => ({
      ...e,
      text: e.text.replaceAll(name, ERASED_NAME),
      patches: e.patches.some((p) => p.id === id || JSON.stringify(p).includes(name)) ? [] : e.patches,
    })),
  };
}

/** 면접을 볼 수 없는 날로 정하거나 푼다. why가 null이면 푼다. */
export const setDayOff = (on: IsoDate, why: string | null): Change => (w) => {
  const rest = (w.interviewTimes.daysOff ?? []).filter((d) => d.on !== on);
  return { ...w, interviewTimes: { ...w.interviewTimes, daysOff: why === null ? rest : [...rest, { on, why }].sort((a, b) => a.on.localeCompare(b.on)) } };
};
export const setInterviewTimes = (interviewTimes: Workplace["interviewTimes"]): Change => (w) => ({ ...w, interviewTimes });
export const saveReport = (r: Workplace["reports"][number]): Change => (w) => ({ ...w, reports: [r, ...w.reports.filter((x) => x.id !== r.id)] });
/** 정한 날이 지난 정보를 모두 지운다. */
export const eraseDue: Change = (w) => w.applicants.reduce((x, a) => {
  const on = purgeOn(a);
  return on && on <= w.today ? eraseApplicant(a.id)(x) : x;
}, w.pastRecords.filter((p) => p.keepUntil < w.today).reduce((x, p) => erasePast(p.id)(x), w));
