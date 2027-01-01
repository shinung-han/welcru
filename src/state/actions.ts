import { defaultStart, PHASES, trainingOf } from "@/domain/onboarding";
import type { ReadRoster } from "@/domain/import-roster";
import { emptyReview, isOpen, openWeekly, type Slot } from "@/domain/interview";
import { pendingSwaps } from "@/domain/matching";
import { messageLabel, writeMessage } from "@/domain/messages";
import { ERASED_NAME, KEEP_MONTHS, PURGE_DAYS, purgeOn } from "@/domain/privacy";
import { addDays, addMonths, daysBetween, formatClock, formatDay, isWeekend, weekdayOf } from "@/domain/dates";
import { withRo } from "@/domain/josa";
import { placeName } from "@/domain/department";
import type { SettingsDraft } from "@/domain/settings-draft";
import { settingsApplied } from "./apply-settings";
import { placeOn, plannedMove, samePlace, wishPlace } from "@/domain/transfer";
import { openPlaces, planOf } from "@/domain/seats";
import { forgetReads } from "@/domain/ai-record";
import type { AiFix, Applicant, Answers, DeptId, Hire, IsoDate, Message, OnboardingStep, Outcome, Place, PostingSeat, Review, RosterCell, ShiftId, Staff, Stamped, SwapCase, Transfer, Workplace } from "@/domain/types";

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

/** 지금까지 쓴 가장 큰 번호. 지웠지만 되돌릴 수 있는 것의 번호도 다시 쓰지 않는다. */
const lastNumber = (w: Workplace, list: string, items: { id: string }[]) =>
  Math.max(0, ...[...items, ...w.log.flatMap((e) => e.patches.filter((p) => p.list === list))].map((x) => Number(x.id.split("-")[1]) || 0));

export const addApplicants = (people: Omit<Applicant, "id" | "answers">[]): Change => (w) => {
  const last = lastNumber(w, "applicants", w.applicants);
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
      return p.wish ? p : { ...p, wish: { shift: c.to, ...(c.toDept ? { dept: c.toDept } : {}), saidOn: w.today } };
    }),
  };
};

/** 본인이 동의한 건만 승인할 수 있다. */
export const approveSwap = (id: string, on?: IsoDate): Change => (w) => syncSwaps({
  ...w,
  swaps: w.swaps.map((s) => (s.id === id && s.status === "동의" ? { ...s, status: "승인", on } : s)),
});
/** 옮기는 날을 고친다. 비우면 다시 발령일을 따라간다. */
export const setSwapDate = (id: string, on?: IsoDate): Change => (w) => syncSwaps({
  ...w,
  swaps: w.swaps.map((s) => (s.id === id && s.status === "승인" ? { ...s, on } : s)),
});
export const cancelSwap = (id: string): Change => (w) => syncSwaps({
  ...w,
  swaps: w.swaps.filter((s) => s.id !== id),
});
const swapMoveId = (c: SwapCase) => `transfer-${c.id}`;
/**
 * 합격이 정해진 자리 조정을 근무자의 이동 예정으로 맞춰 둔다. 발령일이 바뀌면 따라가고, 조정이 없어지면 이동도 거둔다.
 * 날짜가 되었으면 바로 옮긴다. 발령일도 옮기는 날도 없으면 날짜가 생길 때까지 기다린다.
 */
export const syncSwaps: Change = (before) => {
  const live = new Map(before.swaps.filter((c) => c.status === "승인").map((c) => [swapMoveId(c), c]));
  const dateOf = (c?: SwapCase) => { const h = c && before.hires.find((x) => x.applicantId === c.applicantId); return h ? c.on ?? h.startsOn : null; };
  const stale = before.staff.filter((p) => { const t = plannedMove(p); return t?.id.startsWith("transfer-swap-") && dateOf(live.get(t.id)) !== t.on; });
  const cleared = forEach(stale, (p) => dropMove(p.id))(before);
  return settleTransfers([...live.values()].reduce((w, c) => {
    const on = dateOf(c);
    const p = w.staff.find((x) => x.id === c.staffId);
    if (!on || !p || p.lastDay || plannedMove(p)) return w;
    return bookMove(p, { id: swapMoveId(c), on, to: { dept: c.toDept ?? p.dept, shift: c.to }, why: "본인 요청", note: "자리 맞추기로 옮김" })(w);
  }, cleared));
};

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

export const addPosting = (seats: PostingSeat[]): Change => (w) => {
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

/** 올린 근무표로 직원과 시간대를 바꾼다. 근무표에 없는 사람은 지우지 않고 퇴사한 직원으로 옮긴다. */
/** 파일에 없는 사람은 근무까지 그대로 두고, 사용자가 퇴사로 고른 사람(leave)만 퇴사로 옮긴다. */
export const applyRoster = (read: Pick<ReadRoster, "staff" | "cells">, leave: string[] = []): Change => (w) => {
  const kept = new Set(read.staff.map((p) => p.id));
  const others = w.staff.filter((p) => !kept.has(p.id));
  const gone = others.filter((p) => !p.lastDay && leave.includes(p.id));
  const next: Workplace = {
    ...w,
    staff: [...read.staff, ...others],
    roster: { ...w.roster, cells: { ...w.roster.cells, ...read.cells } },
    hires: w.hires.map((h) => { const p = read.staff.find((x) => x.id === h.staffId); return p ? { ...h, dept: p.dept, shift: p.shift } : h; }),
    swaps: w.swaps.filter((c) => c.status === "완료" || !read.staff.some((p) => p.id === c.staffId && p.shift !== c.from)),
  };
  return forEach(gone, (p) => setLeaving(p.id, addDays(w.today, -1), ""))(next);
};

/** 설정 화면에서 고친 것을 한 번에 반영한다. */
export const applySettings = (draft: SettingsDraft): Change => (w) => renamePlanned(settingsApplied(draft, w));
/** 예정된 이동은 바뀐 부서와 시간대 이름으로 다시 적는다. 끝난 이동은 그때 이름으로 둔다. */
const renamePlanned: Change = (w) => (!w.staff.some(plannedMove) ? w : {
  ...w, staff: w.staff.map((p) => (!plannedMove(p) ? p : { ...p, transfers: p.transfers!.map((t) => (t.done ? t : { ...t, fromName: placeName(w, t.from.dept, t.from.shift), toName: placeName(w, t.to.dept, t.to.shift) })) })),
});
export const setPayday = (payday: number): Change => (w) => ({ ...w, payday });
/** 지원 부서를 바꾸면 다른 부서의 근무자와 맞추던 자리 조정은 근거가 없어져 지운다. */
export const setApplicantDept = (id: string, dept: DeptId | undefined): Change => (w) => ({
  ...patchApplicant(id, { dept })(w),
  swaps: w.swaps.filter((c) => c.applicantId !== id || c.status === "완료" || dept === undefined || w.staff.find((p) => p.id === c.staffId)?.dept === dept),
});

/* 직원 */

type StaffInfo = Pick<Staff, "name" | "dept" | "shift" | "weekend" | "phone" | "joinedOn" | "wish">;
const daysOf = (w: Workplace) => Object.values(w.roster.cells)[0]?.length ?? 31;
const dayAt = (w: Workplace, i: number) => `${w.roster.month}-${String(i + 1).padStart(2, "0")}`;
/** from부터 평일마다 고정 시간대로 일하는 한 달 */
const rowFrom = (w: Workplace, from: IsoDate, shift: ShiftId): RosterCell[] =>
  Array.from({ length: daysOf(w) }, (_, i) => (dayAt(w, i) >= from && !isWeekend(dayAt(w, i)) ? { shift } : { off: true }));

/** 직원 정보를 고친다. 시간대를 바꾸면 오늘부터의 근무표에서 전 시간대로 적힌 칸도 바꾼다. */
export const editStaff = (id: string, patch: StaffInfo): Change => (w) => {
  const old = w.staff.find((p) => p.id === id);
  if (!old) return w;
  const p: Staff = { ...old, ...patch, wish: patch.wish && samePlace({ dept: patch.wish.dept ?? patch.dept, shift: patch.wish.shift }, patch) ? undefined : patch.wish };
  const goal = wishPlace(p);
  const row = w.roster.cells[id];
  const cells = p.shift === old.shift || !row ? w.roster.cells
    : { ...w.roster.cells, [id]: row.map((c, i): RosterCell => (dayAt(w, i) >= w.today && "shift" in c && c.shift === old.shift ? { shift: p.shift } : c)) };
  return {
    ...w,
    staff: w.staff.map((x) => (x.id === id ? p : x)),
    roster: { ...w.roster, cells },
    hires: w.hires.map((h) => (h.staffId === id ? { ...h, name: p.name, dept: p.dept, shift: p.shift } : h)),
    swaps: w.swaps.filter((c) => c.staffId !== id || c.status === "완료" || c.status === "거절" || (p.dept === old.dept && p.shift === old.shift && goal !== null && samePlace(goal, { dept: c.toDept ?? p.dept, shift: c.to }))),
  };
};

/** 채용 절차 없이 직원을 바로 넣는다. 들어온 지 30일이 안 됐으면 7일, 14일, 30일 이야기도 챙긴다. */
export const addStaff = (info: StaffInfo & { joinedOn: IsoDate }): Change => (w) => {
  const id = nextStaffId(w);
  const done = Object.fromEntries([...PHASES[0].steps, ...PHASES[1].steps, ...PHASES[2].steps].map((s) => [s, info.joinedOn]));
  const isNew = daysBetween(info.joinedOn, w.today) < 30;
  const hire: Hire = { id: `hire-${id}`, name: info.name, dept: info.dept, shift: info.shift, startsOn: info.joinedOn, staffId: id, done, papers: ["등본", "사진", "통장사본"], talks: [] };
  return {
    ...w,
    staff: [...w.staff, { id, ...info }],
    roster: { ...w.roster, cells: { ...w.roster.cells, [id]: rowFrom(w, info.joinedOn, info.shift) } },
    hires: isNew ? [...w.hires, { ...hire, trainOn: trainingOf(hire)!.from }] : w.hires,
  };
};

/** 마지막 근무일과 이유를 적는다. 앞날이면 퇴사 예정이 되고, 배치판의 빈자리로 바로 센다. */
export const setLeaving = (id: string, lastDay: IsoDate, reason: string): Change => (before) => {
  const move = before.staff.filter((p) => p.id === id).map(plannedMove)[0];
  // 옮기기 전에 그만두면 이동도 없던 일이 된다.
  const w = move && move.on > lastDay ? cancelTransfer(id)(before) : before;
  return {
  ...w,
  staff: w.staff.map((p) => (p.id === id ? { ...p, lastDay, leftReason: reason || undefined, wish: undefined } : p)),
  hires: w.hires.map((h) => (h.staffId === id ? { ...h, left: { lastDay, reason } } : h)),
  swaps: w.swaps.filter((c) => c.staffId !== id || c.status === "완료" || c.status === "거절"),
  };
};
/** 퇴사를 거둔다. 비워 둔 근무표는 평일 고정 시간대로 다시 채운다. */
export const cancelLeaving = (id: string): Change => (w) => {
  const p = w.staff.find((x) => x.id === id);
  if (!p?.lastDay) return w;
  const last = p.lastDay;
  const row = w.roster.cells[id]?.map((c, i): RosterCell => (dayAt(w, i) > last && "off" in c && !isWeekend(dayAt(w, i)) ? { shift: placeOn(p, dayAt(w, i)).shift } : c));
  return {
    ...w,
    staff: w.staff.map((x) => (x.id === id ? { ...x, lastDay: undefined, leftReason: undefined } : x)),
    hires: w.hires.map((h) => (h.staffId === id ? { ...h, left: undefined } : h)),
    roster: { ...w.roster, cells: { ...w.roster.cells, [id]: row ?? rowFrom(w, last < w.today ? w.today : last, p.shift) } },
  };
};

/* 부서 이동 */

type TransferInfo = Pick<Transfer, "on" | "to" | "why" | "note">;
const patchStaff = (id: string, f: (p: Staff) => Staff): Change => (w) => ({ ...w, staff: w.staff.map((p) => (p.id === id ? f(p) : p)) });
/** from부터의 근무표에서 전 시간대로 적힌 칸만 새 시간대로 바꾼다. */
const swapCells = (id: string, from: IsoDate, a: ShiftId, b: ShiftId): Change => (w) => {
  const row = w.roster.cells[id];
  if (!row || a === b) return w;
  return { ...w, roster: { ...w.roster, cells: { ...w.roster.cells, [id]: row.map((c, i): RosterCell => (dayAt(w, i) >= from && "shift" in c && c.shift === a ? { shift: b } : c)) } } };
};
/** 새 달 근무표에 예정된 이동을 반영한다. */
export const withPlannedMoves: Change = (w) =>
  forEach(w.staff.filter((p) => plannedMove(p)), (p) => { const t = plannedMove(p)!; return swapCells(p.id, t.on, t.from.shift, t.to.shift); })(w);

/** 이동 예정을 적고, 이동일부터의 근무표를 바꾼다. */
const bookMove = (p: Staff, info: TransferInfo & { id: string }): Change => (w) => {
  const from = { dept: p.dept, shift: p.shift };
  const t: Transfer = { ...info, from, fromName: placeName(w, from.dept, from.shift), toName: placeName(w, info.to.dept, info.to.shift), done: false };
  return chain(patchStaff(p.id, (x) => ({ ...x, transfers: [...(x.transfers ?? []), t] })), swapCells(p.id, info.on, from.shift, info.to.shift))(w);
};
const dropMove = (id: string): Change => (w) => {
  const t = w.staff.filter((p) => p.id === id).map(plannedMove)[0];
  return !t ? w : chain(patchStaff(id, (p) => ({ ...p, transfers: p.transfers!.filter((x) => x.done) })), swapCells(id, t.on, t.to.shift, t.from.shift))(w);
};

/** 이동일이 된 사람의 부서와 시간대를 바꾼다. 근무표는 등록할 때 이미 바꿔 두었다. */
export const settleTransfers: Change = (w) => {
  const due = w.staff.filter((p) => (plannedMove(p)?.on ?? "9") <= w.today);
  return due.reduce((x, p): Workplace => {
    const { to, id } = plannedMove(p)!;
    return {
      ...patchStaff(p.id, () => ({ ...p, ...to, wish: undefined, transfers: p.transfers!.map((t) => ({ ...t, done: true })) }))(x),
      hires: x.hires.map((h) => (h.staffId === p.id ? { ...h, ...to } : h)),
      swaps: x.swaps.map((c) => (swapMoveId(c) === id ? { ...c, status: "완료" } : c)),
    };
  }, w);
};
/** 부서나 시간대 이동을 등록한다. 예정된 이동이 있으면 새로 적은 것으로 바꾼다. 앞날이면 그날까지 지금 자리로 둔다. */
export const setTransfer = (id: string, info: TransferInfo): Change => (before) => {
  const w = cancelTransfer(id)(before);
  const p = w.staff.find((x) => x.id === id);
  if (!p || p.lastDay || samePlace(p, info.to)) return before;
  const n = Math.max(0, ...(p.transfers ?? []).map((t) => Number(t.id.split("-")[1]) || 0)) + 1;
  return chain(
    bookMove(p, { ...info, id: `transfer-${n}` }),
    (x) => ({ ...x, swaps: x.swaps.filter((c) => c.staffId !== id || c.status === "완료" || c.status === "거절") }),
    settleTransfers,
  )(w);
};
/** 아직 옮기지 않은 이동을 거둔다. 자리 맞추기로 잡은 이동이면 그 조정도 거둔다. */
export const cancelTransfer = (id: string): Change => (w) => {
  const t = w.staff.filter((p) => p.id === id).map(plannedMove)[0];
  return !t ? w : dropMove(id)({ ...w, swaps: w.swaps.filter((c) => c.status === "완료" || swapMoveId(c) !== t.id) });
};
export const clearTransferNote = (id: string, transferId: string): Change =>
  patchStaff(id, (p) => ({ ...p, transfers: p.transfers?.map((t) => (t.id === transferId ? { ...t, note: "" } : t)) }));

const nextStaffId = (w: Workplace) => `staff-${Math.max(0, ...w.staff.map((p) => Number(p.id.split("-")[1]) || 0)) + 1}`;

/* 문자 */

const messageId = (w: Workplace) => `message-${lastNumber(w, "messages", w.messages) + 1}`;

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

/** AI가 읽은 답장과 사람이 고친 항목을 남긴다. */
export const addAiRead = (applicantId: string, fixes: AiFix[]): Change => (w) => {
  return { ...w, aiReads: [{ id: `read-${lastNumber(w, "aiReads", w.aiReads) + 1}`, on: w.today, applicantId, fixes }, ...w.aiReads] };
};
/** AI의 잘못이 아니었던 것을 기록에서 뺀다. 읽은 건수는 그대로다. */
export const dropFix = (id: string, field: string): Change => (w) => ({ ...w, aiReads: w.aiReads.map((r) => (r.id === id ? { ...r, fixes: r.fixes.filter((x) => x.field !== field) } : r)) });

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
  return o.result === "합격" ? next : syncSwaps({ ...next, swaps: next.swaps.filter((c) => c.applicantId !== id || c.status === "완료") });
};

type Offer = { shift: ShiftId; dept?: DeptId; trainOn?: IsoDate; startsOn: IsoDate | null; overOk?: boolean; reason: string };
export const askDirector = (id: string, r: Offer, stamp: Stamp): Change => chain(
  patchApplicant(id, { request: { ...r, status: "확인 요청" } }),
  addTrail(id, stamp, `확인 요청: 합격. ${r.reason}`),
);
export const askRecheck = (id: string, note: string, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  return a?.request ? chain(patchApplicant(id, { request: { ...a.request, status: "다시 확인" } }), addTrail(id, stamp, `다시 확인 요청: ${note}`))(w) : w;
};
export const cancelRequest = (id: string, stamp: Stamp): Change => chain(patchApplicant(id, { request: undefined }), addTrail(id, stamp, "확인 요청을 거둠"));

/** 합격을 정하고 입사 준비를 시작한다. */
export const accept = (id: string, r: Offer, stamp: Stamp): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a) return w;
  const dept = r.dept ?? a.dept ?? seatDept(w, id, r.shift) ?? w.departments[0].id;
  const hire: Hire = { id: `hire-${id}`, name: a.name, dept, shift: r.shift, trainOn: r.trainOn, startsOn: r.startsOn, applicantId: id, ...(r.overOk ? { overOk: true } : {}), done: {}, papers: [], talks: [] };
  const next = settle(id, { result: "합격", reason: r.reason }, stamp)(w);
  return syncSwaps({ ...next, hires: [...next.hires.filter((h) => h.id !== hire.id), hire] });
};
/** 정원을 넘겨 함께 일하기로 정하거나, 다시 자리를 맞추기로 한다. */
export const setOverOk = (hireId: string, overOk: boolean): Change => (w) => patchHire(hireId, () => ({ overOk: overOk || undefined }))(w);
/** 아직 발령 전인 합격자의 자리를 바꾼다. 전 자리 때문에 잡은 조정은 거둔다. */
export const setHirePlace = (hireId: string, to: Place): Change => (w) => {
  const h = w.hires.find((x) => x.id === hireId);
  if (!h || h.staffId) return w;
  return syncSwaps({ ...patchHire(hireId, () => ({ ...to, overOk: undefined }))(w), swaps: w.swaps.filter((c) => c.applicantId !== h.applicantId || c.status === "완료") });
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

/** 그 시간대에 받을 자리가 있는 부서. 이 지원자를 위해 승인한 자리 조정이 있으면 옮기는 근무자의 부서가 먼저다. */
function seatDepts(w: Workplace, applicantId: string, shift: ShiftId): DeptId[] {
  const pending = pendingSwaps(w);
  const mine = pending.filter((c) => c.applicantId === applicantId && c.from === shift && c.status === "승인")
    .flatMap((c) => w.staff.find((p) => p.id === c.staffId)?.dept ?? []);
  const open = openPlaces(w, planOf(pending.filter((c) => c.applicantId !== applicantId), w.hires)).filter((p) => p.shift.id === shift).map((p) => p.dept.id);
  return [...mine, ...open];
}
/** 지원 부서가 있으면 그 부서만 본다. */
export const seatDept = (w: Workplace, applicantId: string, shift: ShiftId): DeptId | undefined => {
  const dept = w.applicants.find((a) => a.id === applicantId)?.dept;
  return seatDepts(w, applicantId, shift).find((d) => !dept || d === dept);
};
export const hasSeat = (w: Workplace, applicantId: string, shift: ShiftId, dept?: DeptId): boolean =>
  dept ? seatDepts(w, applicantId, shift).includes(dept) : seatDept(w, applicantId, shift) !== undefined;

/* 입사와 30일 */

const patchHire = (id: string, patch: (h: Hire) => Partial<Hire>): Change => (w) => ({
  ...w, hires: w.hires.map((h) => (h.id === id ? { ...h, ...patch(h) } : h)),
});
/** 교육 날짜를 정한다. 발령일이 비었거나 교육과 겹치면 교육 다음 평일로 잡는다. */
export const setTraining = (id: string, trainOn: IsoDate, trainEnd?: IsoDate): Change => (w) => syncSwaps(
  patchHire(id, (h) => {
    const to = trainingOf({ trainOn, trainEnd, startsOn: null })!.to;
    const keep = h.staffId || (h.startsOn && h.startsOn > to);
    return { trainOn, trainEnd, startsOn: keep ? h.startsOn : defaultStart(trainOn, w.today, trainEnd) ?? h.startsOn };
  })(w));

/**
 * 발령일을 정하거나 고친다. 지난 날짜도 된다.
 * 오늘이거나 지났으면 근무자 명단에 넣고, 일하던 사람을 앞날로 미루면 명단에서 뺀다.
 */
export const setStartDate = (id: string, startsOn: IsoDate): Change => (w) => {
  const h = w.hires.find((x) => x.id === id);
  if (!h || h.left) return w;
  const next = patchHire(id, () => ({ startsOn }))(w);
  if (!h.staffId) return startHires(next);
  return startsOn > w.today ? syncSwaps(undoStart(h)(next)) : { ...next, staff: next.staff.map((p) => (p.id === h.staffId ? { ...p, joinedOn: startsOn } : p)), roster: { ...next.roster, cells: moveStart(next, h, startsOn) } };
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
/** 일을 시작한 것을 거둔다. 발령일에 맞춰 옮긴 근무자도 원래 자리로 돌린다. 날짜를 따로 정한 이동은 그대로 둔다. */
const undoStart = (h: Hire): Change => (w) => {
  const swap = h.applicantId ? w.swaps.find((c) => c.status === "완료" && !c.on && c.applicantId === h.applicantId) : undefined;
  const cells = { ...w.roster.cells };
  delete cells[h.staffId!];
  if (swap && cells[swap.staffId]) {
    cells[swap.staffId] = cells[swap.staffId].map((c, i) => (h.startsOn && dateOfCell(w, i) >= h.startsOn && "shift" in c && c.shift === swap.to ? { ...c, shift: swap.from } : c));
  }
  return {
    ...patchHire(h.id, () => ({ staffId: undefined }))(w),
    staff: w.staff.filter((p) => p.id !== h.staffId).map((p) => (p.id === swap?.staffId ? { ...p, shift: swap.from, dept: swap.fromDept ?? p.dept, transfers: p.transfers?.filter((t) => t.id !== swapMoveId(swap)) } : p)),
    roster: { ...w.roster, cells },
    swaps: w.swaps.map((c) => (c.id === swap?.id ? { ...c, status: "승인" } : c)),
  };
};
export const setPapers = (id: string, papers: string[]): Change => (w) =>
  patchHire(id, (h) => ({ papers, done: { ...h.done, 서류: papers.length === 3 ? h.done.서류 ?? w.today : undefined } }))(w);
export const setStep = (id: string, step: OnboardingStep, done: boolean): Change => (w) =>
  patchHire(id, (h) => ({ done: { ...h.done, [step]: done ? w.today : undefined } }))(w);

/** 7일, 14일, 30일째 이야기. 옮기고 싶다는 답은 배치판의 희망으로도 남긴다. */
export const saveTalk = (id: string, talk: Omit<Hire["talks"][number], "on">, wish?: { shift: ShiftId; dept?: DeptId }): Change => (w) => {
  const h = w.hires.find((x) => x.id === id);
  if (!h) return w;
  const next = patchHire(id, () => ({
    done: { ...h.done, [talk.step]: w.today },
    talks: [...h.talks.filter((t) => t.step !== talk.step), { ...talk, on: w.today }],
  }))(w);
  return !h.staffId ? next : {
    ...next,
    staff: next.staff.map((p) => (p.id !== h.staffId ? p : talk.plan === "옮기고 싶음" && wish ? { ...p, wish: { ...wish, saidOn: w.today } } : p)),
  };
};
export const leaveJob = (id: string, lastDay: IsoDate, reason: string): Change => (w) => {
  const staffId = w.hires.find((x) => x.id === id)?.staffId;
  return staffId ? setLeaving(staffId, lastDay, reason)(w) : w;
};
/** 급여일이 지났는데 교육비를 못 받았다는 말을 적는다. null이면 기록을 지운다. */
export const setUnpaid = (id: string, note: string | null): Change => (w) => patchHire(id, () => ({ unpaid: note === null ? undefined : { saidOn: w.today, note } }))(w);
export const solveUnpaid = (id: string): Change => (w) => patchHire(id, (h) => ({ unpaid: h.unpaid && { ...h.unpaid, solvedOn: w.today } }))(w);
/** 합격했지만 일을 시작하지 않기로 했다. 함께 옮기려던 근무자도 그대로 남는다. */
export const giveUpJoining = (hireId: string, reason: string, stamp: Stamp): Change => (w) => {
  const h = w.hires.find((x) => x.id === hireId);
  if (!h || h.staffId) return w;
  const next = { ...w, hires: w.hires.filter((x) => x.id !== hireId) };
  return h.applicantId ? settle(h.applicantId, { result: "입사 포기", reason }, stamp)(next) : next;
};

/** 발령일이 된 사람을 근무자로 옮긴다. 이날 옮기기로 한 근무자도 함께 옮긴다. */
export const startHires: Change = (w) => syncSwaps(
  w.hires.filter((h) => !h.staffId && h.startsOn && h.startsOn <= w.today).reduce((x, h): Workplace => {
    const id = nextStaffId(x);
    const from = h.startsOn!;
    const cellsFrom = (row: RosterCell[], shift: ShiftId) => row.map((c, i): RosterCell => {
      const date = `${x.roster.month}-${String(i + 1).padStart(2, "0")}`;
      return date >= from && !isWeekend(date) ? { shift } : c;
    });
    const empty: RosterCell[] = Array.from({ length: Object.values(x.roster.cells)[0]?.length ?? 31 }, () => ({ off: true }));
    const phone = x.applicants.find((a) => a.id === h.applicantId)?.phone;
    const person: Staff = { id, name: h.name, dept: h.dept, shift: h.shift, weekend: "없음", joinedOn: from, ...(phone ? { phone } : {}) };
    const cells = { ...x.roster.cells, [id]: cellsFrom(empty, h.shift) };
    return {
      ...x,
      staff: [...x.staff, person],
      roster: { ...x.roster, cells },
      hires: x.hires.map((y) => (y.id === h.id ? { ...y, staffId: id, trainOn: y.trainOn ?? trainingOf(y)?.from } : y)),
    };
  }, w));

/** 보류했던 사람에게 다시 연락한다. 상황이 바뀌었을 수 있어 답을 비우고 처음부터 묻는다. */
export const askAgain = (pastId: string, shift: ShiftId, dept?: DeptId): Change => (w) => {
  const past = w.pastRecords.find((p) => p.id === pastId);
  const posting = w.postings.find((p) => !p.closedOn) ?? w.postings[0];
  if (!past || w.applicants.some((a) => a.pastId === pastId && !a.outcome)) return w;
  const next = addApplicants([{ postingId: posting.id, name: past.name, phone: past.phone, note: "지난 지원자에게 다시 연락", pastId, dept }])(w);
  return draftMessage(next.applicants[0].id, "조건 다시 묻기", { shift })(next);
};

/** 잘못 등록한 지원자를 지울 수 있는지. 합격해 입사를 준비하거나 직원이 된 사람은 그 화면에서 다룬다. */
export const canRemove = (a: Applicant, w: Workplace) => !a.erased && !w.hires.some((h) => h.applicantId === a.id);
/** 지원자를 목록에서 지운다. 받은 답, 문자, 면접 기록, 진행 중인 자리 조정도 함께 지우고, 지원자 수에서도 뺀다. */
export const removeApplicants = (ids: string[]): Change => (w) => {
  const going = new Set(w.applicants.filter((a) => ids.includes(a.id) && canRemove(a, w)).map((a) => a.id));
  return going.size ? {
    ...w,
    applicants: w.applicants.filter((a) => !going.has(a.id)),
    messages: w.messages.filter((m) => !going.has(m.applicantId)),
    swaps: w.swaps.filter((c) => !going.has(c.applicantId)),
    aiReads: forgetReads(w.aiReads, [...going]),
  } : w;
};

/* 저장한 문자 문구 */

/** 같은 쓰임에 같은 이름이 있으면 덮어쓴다. */
export const saveTemplate = (use: string, name: string, text: string): Change => (w) => {
  const list = w.templates ?? [];
  const old = list.find((t) => t.use === use && t.name === name);
  if (old) return { ...w, templates: list.map((t) => (t === old ? { ...t, text } : t)) };
  const n = Math.max(0, ...list.map((t) => Number(t.id.split("-")[1]))) + 1;
  return { ...w, templates: [...list, { id: `template-${n}`, use, name, text }] };
};
export const removeTemplate = (id: string): Change => (w) => ({ ...w, templates: w.templates?.filter((t) => t.id !== id) });
/** 새 문자를 만들 때 먼저 쓸 문구를 정한다. 쓰임마다 하나다. */
export const setFirstTemplate = (id: string, on: boolean): Change => (w) => {
  const use = w.templates?.find((t) => t.id === id)?.use;
  return { ...w, templates: w.templates?.map((t) => (t.use === use ? { ...t, first: on && t.id === id } : t)) };
};

/* 개인정보 */

/** 지원 정보를 지운다. 동의한 사람만 이름, 연락처, 면접 기록을 남긴다. 기록과 되돌리기에서도 지운다. */
export const eraseApplicant = (id: string): Change => (w) => {
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.outcome || a.erased) return w;
  const kept = a.keepConsent && a.outcome.result !== "합격" ? [{
    id: `past-${id}`, name: a.name, phone: a.phone, appliedOn: w.postings.find((p) => p.id === a.postingId)?.postedOn ?? a.outcome.on,
    result: a.outcome.result, reason: a.outcome.reason, keepUntil: addMonths(a.outcome.on, KEEP_MONTHS), shifts: a.answers?.shifts, dept: a.dept,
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
    aiReads: forgetReads(w.aiReads, [id]),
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
      patches: e.patches.some((p) => { const s = JSON.stringify(p); return p.id === id || s.includes(name) || s.includes(`"applicantId":"${id}"`); }) ? [] : e.patches,
    })),
  };
}

/** 면접을 볼 수 없는 날로 정하거나 푼다. why가 null이면 푼다. */
export const setDayOff = (on: IsoDate, why: string | null): Change => (w) => {
  const rest = (w.interviewTimes.daysOff ?? []).filter((d) => d.on !== on);
  return { ...w, interviewTimes: { ...w.interviewTimes, daysOff: why === null ? rest : [...rest, { on, why }].sort((a, b) => a.on.localeCompare(b.on)) } };
};
const patchTimes = (patch: Partial<Workplace["interviewTimes"]>): Change => (w) => ({ ...w, interviewTimes: { ...w.interviewTimes, ...patch } });
/** 매주 되풀이하는 기본을 바꾼다. 날짜별로 따로 정한 것은 그대로다. */
export const setWeeklyTimes = (day: string, ats: string[], open: boolean): Change => (w) => {
  const keys = ats.map((at) => `${day} ${at}`);
  const rest = w.interviewTimes.closed.filter((k) => !keys.includes(k));
  return patchTimes({ closed: open ? rest : [...rest, ...keys] })(w);
};
/** 그 날짜만 바꾼다. 기본과 같아지면 따로 정한 표시를 지운다. 지난 날짜의 것은 더 쓰지 않아 함께 지운다. */
export const setDateTimes = (on: IsoDate, ats: string[], open: boolean): Change => (w) => {
  const changes = Object.fromEntries(Object.entries(w.interviewTimes.changes).filter(([k]) => k.slice(0, 10) >= w.today));
  for (const at of ats) {
    if (openWeekly(w, weekdayOf(on), at) === open) delete changes[`${on} ${at}`];
    else changes[`${on} ${at}`] = open;
  }
  return patchTimes({ changes })(w);
};
/** 쉬는 날을 연다. 기본에서도 모두 쉬는 날(주말)이면 모든 시각을 연다. */
export const openDate = (on: IsoDate): Change => (w) => {
  const next = setDayOff(on, null)(w);
  const { times } = next.interviewTimes;
  return times.some((at) => isOpen(next, { on, at })) ? next : setDateTimes(on, times, true)(next);
};
/** 그 날짜들을 매주 기본으로 되돌린다. */
export const resetDates = (days: IsoDate[]): Change => (w) => patchTimes({
  changes: Object.fromEntries(Object.entries(w.interviewTimes.changes).filter(([k]) => !days.includes(k.slice(0, 10)))),
  daysOff: w.interviewTimes.daysOff?.filter((d) => !days.includes(d.on)),
})(w);
/** 새 시각은 모두 쉬는 것으로 더한다. 필요한 요일이나 날짜만 연다. */
export const addInterviewTime = (at: string): Change => (w) => {
  const { times, closed } = w.interviewTimes;
  return times.includes(at) ? w : patchTimes({ times: [...times, at].sort(), closed: [...closed, ...["월", "화", "수", "목", "금", "토", "일"].map((d) => `${d} ${at}`)] })(w);
};
export const removeInterviewTime = (at: string): Change => (w) => patchTimes({
  times: w.interviewTimes.times.filter((t) => t !== at), closed: w.interviewTimes.closed.filter((k) => !k.endsWith(` ${at}`)),
  changes: Object.fromEntries(Object.entries(w.interviewTimes.changes).filter(([k]) => !k.endsWith(` ${at}`))),
})(w);
export const setInterviewTimes = (interviewTimes: Workplace["interviewTimes"]): Change => (w) => ({ ...w, interviewTimes });
export const saveReport = (r: Workplace["reports"][number]): Change => (w) => ({ ...w, reports: [r, ...w.reports.filter((x) => x.id !== r.id)] });
export const saveWorkLog = (d: Workplace["worklogs"][number]): Change => (w) => ({ ...w, worklogs: [d, ...w.worklogs.filter((x) => x.id !== d.id)] });
/** 목록에서 지운 지원자를 되돌릴 수 있게 남겨 둔 값은 7일 뒤에 마저 지운다. */
const forgetRemoved: Change = (w) => {
  const due = w.log.filter((e) => addDays(e.at.slice(0, 10), PURGE_DAYS) <= w.today)
    .flatMap((e) => e.patches.filter((p) => p.list === "applicants" && !p.after && !w.applicants.some((a) => a.id === p.id)).map((p) => p.before as Applicant));
  return due.reduce((x, a) => {
    const shared = [...x.applicants, ...x.staff, ...x.pastRecords].some((p) => p.name === a.name);
    const about = (p: { id: string; before: unknown; after: unknown }) => p.id === a.id || [p.before, p.after].some((v) => (v as { applicantId?: string } | null)?.applicantId === a.id);
    return shared ? { ...x, log: x.log.map((e) => (e.patches.some(about) ? { ...e, patches: [] } : e)) } : scrub(x, a.name, a.id);
  }, w);
};
/** 합격해 지원 정보를 계속 두는 사람의 것도 답장의 말은 6개월 뒤에 지운다. */
const forgetOldReads: Change = (w) => {
  const old = w.aiReads.filter((r) => r.applicantId && addMonths(r.on, KEEP_MONTHS) <= w.today);
  return old.length ? {
    ...w, aiReads: w.aiReads.map((r) => (old.includes(r) ? forgetReads([r], [r.applicantId!])[0] : r)),
    log: w.log.map((e) => (e.patches.some((p) => p.list === "aiReads" && old.some((r) => r.id === p.id)) ? { ...e, patches: [] } : e)),
  } : w;
};
/** 정한 날이 지난 정보를 모두 지운다. */
export const eraseDue: Change = (w) => w.applicants.reduce((x, a) => {
  const on = purgeOn(a);
  return on && on <= w.today ? eraseApplicant(a.id)(x) : x;
}, w.pastRecords.filter((p) => p.keepUntil < w.today).reduce((x, p) => erasePast(p.id)(x), forgetRemoved(forgetOldReads(w))));
