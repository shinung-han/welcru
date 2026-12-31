import { addDays, formatDay, mondayOf } from "./dates";
import { interviewsOf, undecided } from "./interview";
import { missingPapers, trainingOf } from "./onboarding";
import { countSeats, totalGap } from "./seats";
import { placeName } from "./department";
import { shiftName } from "./shift-name";
import type { Applicant, Workplace } from "./types";

/** 답을 했거나 통화로 확인한 사람. 정보를 지운 뒤에도 수는 남는다. */
export const isConfirmed = (a: Applicant) => a.answers !== null || a.erased?.confirmed === true;

export type Funnel = { label: string; count: number; from: string }[];

/** 진행 중인 공고의 지원자를 단계별로 센다. 적어 둔 기록에서만 센다. */
export function funnelOf(w: Workplace): Funnel {
  const all = w.applicants;
  const confirmed = all.filter(isConfirmed).length;
  const promised = interviewsOf(w);
  const past = promised.filter(({ i }) => i.attended !== undefined);
  const came = past.filter(({ i }) => i.attended).length;
  const hired = all.filter((a) => a.outcome?.result === "합격" || a.outcome?.result === "입사 포기");
  const gaveUp = hired.filter((a) => a.outcome?.result === "입사 포기").length;
  return [
    { label: "지원", count: all.length, from: "지원자 명단에 있는 사람을 셌습니다." },
    { label: "조건 확인", count: confirmed, from: `문자로 답했거나 통화로 확인한 사람입니다. ${all.length - confirmed}명은 답이 없습니다.` },
    { label: "면접 약속", count: promised.length, from: "면접 날짜와 시간이 정해진 사람입니다. 지원을 취소한 사람은 뺐습니다." },
    { label: "면접 참석", count: came, from: past.length ? `면접일이 지난 ${past.length}명 중 ${past.length - came}명이 오지 않아 참석률은 ${Math.round((came / past.length) * 100)}%입니다.` : "아직 끝난 면접이 없습니다." },
    { label: "합격", count: hired.length, from: gaveUp ? `이 중 ${gaveUp}명은 입사하지 않기로 했습니다.` : "소장이 합격을 승인한 사람입니다." },
  ];
}

export type ReportRow = { id: string; name: string; need: number; now: number; coming: string[]; gap: number };

export function reportRows(w: Workplace): ReportRow[] {
  return countSeats(w).map(({ shift, need, filled, gap }) => {
    const coming = w.hires.filter((h) => !h.staffId && h.shift === shift.id).map((h) => h.name);
    return { id: shift.id, name: shift.name, need, now: filled - coming.length, coming, gap };
  });
}

/** 부서마다 모든 시간대를 더한 인원 */
export const deptRows = (w: Workplace) =>
  w.departments.map((d) => {
    const seats = countSeats(w, {}, d.id);
    const sum = (k: "need" | "filled" | "gap") => seats.reduce((n, s) => n + s[k], 0);
    return { id: d.id, name: d.name, need: sum("need"), filled: sum("filled"), gap: sum("gap"), where: seats.filter((s) => s.gap).map((s) => `${s.shift.name} ${s.gap}명`).join(", ") };
  });

/** 이번 주(월~금) 기록으로 만든 초안. 사람이 읽고 고친 뒤 저장한다. */
export function draftReport(w: Workplace) {
  const from = mondayOf(w.today);
  const to = addDays(from, 4);
  const during = (d?: string | null) => Boolean(d && d >= from && d <= to);
  const name = (id: string) => shiftName(w.shifts, id);
  const started = w.hires.filter((h) => during(h.startsOn) && h.startsOn! <= w.today);
  const training = w.hires.filter((h) => during(trainingOf(h)?.from) && trainingOf(h)!.from <= w.today && !started.includes(h));
  const moved = w.swaps.filter((c) => c.status === "완료").flatMap((c) => {
    const joined = started.some((h) => h.applicantId === c.applicantId);
    const staff = w.staff.find((p) => p.id === c.staffId);
    return joined && staff ? [`${staff.name} 님은 본인 희망과 관리자 승인에 따라 ${c.fromDept ? placeName(w, c.fromDept, c.from) : name(c.from)}에서 ${c.toDept ? placeName(w, c.toDept, c.to) : name(c.to)}로 옮겼습니다.`] : [];
  });
  const transfers = w.staff.flatMap((p) => (p.transfers ?? []).map((t) => ({ p, t })));
  // 자리 맞추기로 옮긴 사람은 위에서 이미 적었다. 이동 사유는 보고서에 넣지 않는다.
  const crossed = transfers.filter(({ t }) => t.done && during(t.on) && !t.id.startsWith("transfer-swap"))
    .map(({ p, t }) => `${p.name} 님이 ${t.fromName}에서 ${t.toName}로 부서를 옮겼습니다.`);
  const met = interviewsOf(w).filter(({ i }) => during(i.on) && i.attended !== undefined);
  const decided = w.applicants.filter((a) => a.outcome?.result === "합격" && during(a.outcome.on));
  const gaveUp = w.applicants.filter((a) => a.outcome?.result === "입사 포기" && during(a.outcome.on));
  const left = w.staff.filter((p) => during(p.lastDay) && p.lastDay! < w.today);
  const changes = [
    started.length ? `${started.map((h) => `${h.name} 님이 ${placeName(w, h.dept, h.shift)}에`).join(", ")} 발령받아 일을 시작했습니다.` : "",
    training.length ? `${training.map((h) => `${h.name} 님`).join(", ")}이 교육을 시작했습니다.` : "",
    ...moved,
    ...crossed,
    met.length ? `면접 ${met.length}건 중 ${met.filter(({ i }) => i.attended).length}명이 참석했습니다.` : "",
    decided.length ? `${decided.map((a) => `${a.name} 님`).join(", ")}의 합격이 정해졌습니다.` : "",
    gaveUp.length ? `${gaveUp.map((a) => `${a.name} 님`).join(", ")}은 합격 후 입사하지 않기로 했습니다.` : "",
    left.length ? `${left.map((p) => `${p.name} 님`).join(", ")}이 퇴사했습니다.` : "",
  ].filter(Boolean);
  const open = undecided(w);
  const noDate = w.hires.filter((h) => !h.left && !h.startsOn);
  const papers = w.hires.filter((h) => !h.left && missingPapers(h).length && (trainingOf(h)?.from ?? "9") <= w.today);
  const soon = (d?: string | null) => Boolean(d && d > w.today && d <= addDays(to, 7));
  const plan = (label: string, dateOf: (h: Workplace["hires"][number]) => string | null | undefined) => {
    const list = w.hires.filter((h) => !h.left && soon(dateOf(h)));
    return list.length ? `${list.map((h) => `${h.name} 님(${formatDay(dateOf(h)!)})`).join(", ")}의 ${label}` : "";
  };
  const next = [
    noDate.length ? `${noDate.map((h) => `${h.name} 님`).join("과 ")}의 교육 날짜와 발령일` : "",
    ...papers.map((h) => `${h.name} 님의 ${missingPapers(h).join(", ")}을 받은 뒤 고객사 등록과 사원증 발급`),
    plan("교육 시작", (h) => trainingOf(h)?.from),
    plan("발령", (h) => h.startsOn),
    ...transfers.filter(({ p, t }) => !t.done && !p.lastDay && soon(t.on)).map(({ p, t }) => `${p.name} 님(${formatDay(t.on)})의 ${t.toName} 이동`),
    open.length ? `면접을 본 ${open.length}명의 결정` : "",
  ].filter(Boolean);
  const gap = totalGap(countSeats(w));
  const waiting = w.hires.filter((h) => !h.staffId).length;
  const joined = w.hires.filter((h) => h.applicantId && h.staffId && !h.left).length;
  const title = gap === 0
    ? `모든 빈자리의 사람이 정해졌습니다. ${joined}명이 일을 시작했고 ${waiting}명이 준비하고 있습니다`
    : `빈자리는 ${gap}명 남았습니다`;
  const text = [
    changes.length ? changes.join(" ") : "이번 주에 기록된 변화가 없습니다.",
    ...(next.length ? ["", "다음 주에 할 일", ...next.map((n) => `- ${n}`)] : []),
  ].join("\n");
  return { id: `report-${from}`, from, to, title, text, label: `${formatDay(from)}부터 ${formatDay(to)}까지` };
}
