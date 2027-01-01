import { fitNeeds, needOf, withNeeds } from "@/domain/department";
import { INTERVIEW_MINUTES } from "@/domain/interview";
import { openPlaces } from "@/domain/seats";
import type { DeptId, Shift, Staff, Workplace } from "@/domain/types";
import { DEFAULT_DEPARTMENTS, pastReports, saesol } from "./saesol";

/** 전에 쓰던 기본 이름. 사용자가 바꾸지 않은 경우에만 새 기본 이름으로 바꾼다. */
const OLD_NAME = "새솔타워 시설운영";
const OLD_SHORT = "새솔타워";
const FIRST = DEFAULT_DEPARTMENTS[0].id;

/** 부서가 없던 때의 정원. 기본값 그대로면 기본 부서별 정원을 쓰고, 고친 만큼은 첫 부서에서 더하거나 뺀다. */
function splitNeeds(s: Shift): Shift {
  const seed = saesol.shifts.find((x) => x.id === s.id);
  if (!seed) return fitNeeds(s, DEFAULT_DEPARTMENTS);
  const extra = { weekday: s.weekdayNeed - seed.weekdayNeed, weekend: s.weekendNeed - seed.weekendNeed };
  const first = { weekday: needOf(seed, FIRST).weekday + extra.weekday, weekend: needOf(seed, FIRST).weekend + extra.weekend };
  if (first.weekday < 0 || first.weekend < 0) return fitNeeds({ ...s, needs: undefined }, DEFAULT_DEPARTMENTS);
  return withNeeds(s, { ...seed.needs, [FIRST]: first });
}

/**
 * 부서가 생기기 전에 저장한 자료를 연다. 이름, 시간대, 결정, 근무표는 그대로 두고
 * 없던 값만 채운다. 기본으로 들어 있던 사람은 기본 부서를, 직접 넣은 사람은 빈자리가 있는 부서를 받는다.
 */
export const upgrade = (old: Workplace): Workplace => withDates(withReports(withDepartments(old.worklogs && old.aiReads ? old : { ...old, worklogs: old.worklogs ?? [], aiReads: old.aiReads ?? [] })));
/** 평일만 정하던 때의 자료. 주말은 쉬는 것으로 두고 필요한 날만 열게 한다. */
const withDates = (w: Workplace): Workplace => (w.interviewTimes.changes ? w : {
  ...w, interviewTimes: { ...w.interviewTimes, changes: {}, closed: [...new Set([...w.interviewTimes.closed, ...["토", "일"].flatMap((d) => w.interviewTimes.times.map((at) => `${d} ${at}`))])] },
});
/** 숫자를 남기지 않던 때의 자료에는 견줄 지난 보고가 없어 예시 보고를 채운다. */
const withReports = (w: Workplace): Workplace => (w.reports.some((r) => r.facts) ? w : { ...w, reports: [...w.reports, ...pastReports] });

function withDepartments(old: Workplace): Workplace {
  if (old.departments?.length) return old;
  const swapName = (text: string) => text.replaceAll(OLD_SHORT, saesol.name);
  const isDefault = old.name === OLD_NAME;
  const w: Workplace = {
    ...old,
    name: isDefault ? saesol.name : old.name,
    payday: old.payday ?? saesol.payday,
    departments: DEFAULT_DEPARTMENTS,
    shifts: old.shifts.map(splitNeeds),
    interviewTimes: { ...old.interviewTimes, minutes: INTERVIEW_MINUTES },
    messages: old.messages.map((m) => (m.sentAt ? m : { ...m, text: (isDefault ? swapName(m.text) : m.text).replaceAll("20분 정도", `${INTERVIEW_MINUTES}분 정도`) })),
    // 바꾸기 전 모양으로 되돌리면 부서가 사라지므로 전의 기록은 읽기만 한다.
    log: old.log.map((e) => (e.patches.length ? { ...e, patches: [] } : e)),
  };
  const seedStaff = new Map(saesol.staff.map((p) => [`${p.id} ${p.name}`, p]));
  const seedApplicant = new Map(saesol.applicants.map((a) => [`${a.id} ${a.name}`, a]));
  const applicants = w.applicants.map((a) => ({ ...a, dept: a.dept ?? seedApplicant.get(`${a.id} ${a.name}`)?.dept }));
  const applicantDept = (id?: string): DeptId | undefined => applicants.find((a) => a.id === id)?.dept;
  const swapDept = (applicantId?: string) => {
    const c = w.swaps.find((x) => x.applicantId === applicantId && (x.status === "승인" || x.status === "완료"));
    const p = c && w.staff.find((x) => x.id === c.staffId);
    return p && seedStaff.get(`${p.id} ${p.name}`)?.dept;
  };
  // 부서를 아는 사람부터 채우고, 모르는 사람은 그때 남은 빈자리에 하나씩 둔다.
  let next: Workplace = { ...w, applicants, staff: [], hires: [] };
  const place = (shift: string) => openPlaces(next).find((p) => p.shift.id === shift)?.dept.id ?? FIRST;
  const known = (p: Staff) => {
    const seed = seedStaff.get(`${p.id} ${p.name}`);
    const h = w.hires.find((x) => x.staffId === p.id);
    const from = h && w.applicants.find((a) => a.id === h.applicantId);
    return { dept: seed?.dept ?? swapDept(h?.applicantId) ?? applicantDept(h?.applicantId), phone: p.phone ?? seed?.phone ?? (from?.phone || undefined), joinedOn: p.joinedOn ?? h?.startsOn ?? seed?.joinedOn, leftReason: p.leftReason ?? h?.left?.reason ?? (p.lastDay ? seed?.leftReason : undefined) };
  };
  const rows = w.staff.map((p) => ({ p, k: known(p) }));
  next = { ...next, staff: rows.filter(({ k }) => k.dept).map(({ p, k }) => ({ ...p, ...k, dept: k.dept! })) };
  const deptOf = new Map(next.staff.map((p) => [p.id, p.dept]));
  for (const h of w.hires) {
    const dept = deptOf.get(h.staffId ?? "") ?? swapDept(h.applicantId) ?? applicantDept(h.applicantId) ?? saesol.hires.find((x) => x.id === h.id && x.name === h.name)?.dept ?? place(h.shift);
    next = { ...next, hires: [...next.hires, { ...h, dept }] };
  }
  for (const { p, k } of rows.filter((r) => !r.k.dept)) {
    const dept = next.hires.find((h) => h.staffId === p.id)?.dept ?? place(p.shift);
    deptOf.set(p.id, dept);
    next = { ...next, staff: [...next.staff, { ...p, ...k, dept }] };
  }
  const byId = new Map(next.staff.map((p) => [p.id, p]));
  const seats = (p: Workplace["postings"][number]) => {
    const seed = saesol.postings.find((x) => x.id === p.id && x.name === p.name);
    return seed ? { ...p, seats: seed.seats } : p;
  };
  return { ...next, staff: w.staff.map((p) => byId.get(p.id)!), postings: w.postings.map(seats) };
}
