import type { ReadRoster } from "@/domain/import-roster";
import type { Applicant, Answers, RosterCell, ShiftId, SwapCase, Workplace } from "@/domain/types";

/** 데이터를 바꾸는 규칙. 모두 새 Workplace를 돌려주고 원래 값은 건드리지 않는다. */
type Change = (w: Workplace) => Workplace;

const patchApplicant = (id: string, patch: Partial<Applicant>): Change => (w) => ({
  ...w,
  applicants: w.applicants.map((a) => (a.id === id ? { ...a, ...patch } : a)),
});

/** 조건이 바뀌면 그 지원자의 진행 중인 자리 조정은 근거가 없어져 함께 지운다. */
export const answerQuestions = (id: string, answers: Answers): Change => (w) => ({
  ...patchApplicant(id, { answers, waiting: false })(w),
  swaps: w.swaps.filter((c) => c.applicantId !== id),
});

export const setKeepConsent = (id: string, keepConsent: boolean) => patchApplicant(id, { keepConsent });
export const setWaiting = (id: string, waiting: boolean) => patchApplicant(id, { waiting });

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
  swaps: w.swaps.filter((c) => read.staff.some((p) => p.id === c.staffId && p.shift === c.from)),
});

/** 설정에서 고친 시간대와 근무자를 반영한다. 근거가 사라진 자리 조정은 지운다. */
export const applySettings = (next: Pick<Workplace, "shifts" | "staff">): Change => (w) => ({
  ...w,
  ...next,
  swaps: w.swaps.filter((c) =>
    next.staff.some((p) => p.id === c.staffId && !p.lastDay && (c.status === "거절" || p.wish?.shift === c.to)),
  ),
});
