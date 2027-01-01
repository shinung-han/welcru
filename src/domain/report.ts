import { addDays, daysBetween, formatDay, mondayOf } from "./dates";
import { daysSinceInterview, interviewsOf, LATE_DAYS, undecided } from "./interview";
import { missingPapers, trainingOf } from "./onboarding";
import { countSeats, openPlaces, sumSeats } from "./seats";
import { placeName } from "./department";
import { fitsFor } from "./fits";
import { withRo } from "./josa";
import { plannedMove } from "./transfer";
import type { Applicant, DeptRow, Funnel, Report, ReportFacts, ReportRow, Workplace } from "./types";

/** 답을 했거나 통화로 확인한 사람. 정보를 지운 뒤에도 수는 남는다. */
export const isConfirmed = (a: Applicant) => a.answers !== null || a.erased?.confirmed === true;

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

export function reportRows(w: Workplace): ReportRow[] {
  return countSeats(w).map(({ shift, need, filled, gap }) => {
    const coming = w.hires.filter((h) => !h.staffId && h.shift === shift.id).map((h) => h.name);
    return { id: shift.id, name: shift.name, need, now: filled - coming.length, coming, gap };
  });
}

/** 부서마다 모든 시간대를 더한 인원 */
export const deptRows = (w: Workplace): DeptRow[] =>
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
  const started = w.hires.filter((h) => during(h.startsOn) && h.startsOn! <= w.today);
  const training = w.hires.filter((h) => during(trainingOf(h)?.from) && trainingOf(h)!.from <= w.today && !started.includes(h));
  const transfers = w.staff.flatMap((p) => (p.transfers ?? []).map((t) => ({ p, t })));
  // 이동 사유는 보고서에 넣지 않는다. 자리 맞추기는 모두 본인이 희망한 이동이라 그렇게 적는다.
  const moved = transfers.filter(({ t }) => t.done && during(t.on)).map(({ p, t }) => t.id.startsWith("transfer-swap-")
    ? `${p.name} 님은 본인 희망과 관리자 승인에 따라 ${t.fromName}에서 ${t.toName}로 옮겼습니다.`
    : `${p.name} 님이 ${t.fromName}에서 ${t.toName}로 ${t.from.dept === t.to.dept ? "시간대" : "부서"}를 옮겼습니다.`);
  const met = interviewsOf(w).filter(({ i }) => during(i.on) && i.attended !== undefined);
  const decided = w.applicants.filter((a) => a.outcome?.result === "합격" && during(a.outcome.on));
  const gaveUp = w.applicants.filter((a) => a.outcome?.result === "입사 포기" && during(a.outcome.on));
  const left = w.staff.filter((p) => during(p.lastDay) && p.lastDay! < w.today);
  const changes = [
    started.length ? `${started.map((h) => `${h.name} 님이 ${placeName(w, h.dept, h.shift)}에`).join(", ")} 발령받아 일을 시작했습니다.` : "",
    training.length ? `${training.map((h) => `${h.name} 님`).join(", ")}이 교육을 시작했습니다.` : "",
    ...moved,
    met.length ? `면접 ${met.length}건 중 ${met.filter(({ i }) => i.attended).length}명이 참석했습니다.` : "",
    decided.length ? `${decided.map((a) => `${a.name} 님`).join(", ")}의 합격이 정해졌습니다.` : "",
    gaveUp.length ? `합격한 ${gaveUp.length}명은 입사하지 않기로 했습니다.` : "",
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
  const text = [
    changes.length ? changes.join(" ") : "이번 주에 기록된 변화가 없습니다.",
    ...(next.length ? ["", "다음 주에 할 일", ...next.map((n) => `- ${n}`)] : []),
  ].join("\n");
  return { id: `report-${from}`, from, to, text };
}

export const weekLabel = (r: Pick<Report, "from" | "to">) => `${formatDay(r.from)}부터 ${formatDay(r.to)}까지`;

/** 견줄 지난 보고. 숫자까지 저장한 것 중 이번 주보다 앞선 가장 가까운 보고다. */
export const lastReport = (w: Workplace) =>
  w.reports.filter((r) => r.facts && r.from < mondayOf(w.today)).toSorted((a, b) => b.from.localeCompare(a.from))[0] as (Report & { facts: ReportFacts }) | undefined;

/** 보고서에 적을 숫자와 사실. 모두 기록에서 세고, 까닭을 짐작해 적지 않는다. */
export function factsOf(w: Workplace): ReportFacts {
  const { need, gap } = sumSeats(countSeats(w));
  const leaving = w.staff.filter((p) => p.lastDay).map(({ id, name }) => ({ id, name }));
  const joining = w.hires.filter((h) => !h.left).map(({ id, name }) => ({ id, name }));
  const moves = w.staff.flatMap((p) => (p.lastDay && plannedMove(p) ? [] : (p.transfers ?? []).map((t) => ({ id: t.id, name: `${p.name} 님이 ${t.fromName}에서 ${withRo(t.toName)}` }))));
  const last = lastReport(w);
  return {
    gap, need, leaving, joining, moves,
    last: last ? { gap: last.facts.gap, label: last.from === addDays(mondayOf(w.today), -7) ? "지난주" : `${formatDay(last.from)} 보고` } : null,
    causes: last ? causesOf({ need, leaving, joining, moves }, last.facts) : [],
    points: pointsOf(w),
    requests: w.applicants.filter((a) => a.request?.status === "확인 요청").length,
    funnel: funnelOf(w), rows: reportRows(w), depts: deptRows(w),
  };
}

/** 지난 보고 뒤에 빈자리를 바꾼 기록. 두 보고의 사람을 견줘 새로 생긴 것만 적는다. */
function causesOf(now: Pick<ReportFacts, "need" | "leaving" | "joining" | "moves">, was: ReportFacts): string[] {
  const added = (k: "leaving" | "joining" | "moves") => now[k].filter((x) => !was[k].some((y) => y.id === x.id));
  const names = (list: { name: string }[]) => list.map((x) => `${x.name} 님`).join(", ");
  const left = added("leaving");
  const came = added("joining");
  const dropped = was.joining.filter((x) => !now.joining.some((y) => y.id === x.id) && !now.leaving.some((y) => y.name === x.name));
  const stayed = was.leaving.filter((x) => !now.leaving.some((y) => y.id === x.id));
  const moved = added("moves");
  return [
    left.length ? `퇴사: ${names(left)}의 퇴사가 정해져 ${left.length}자리가 더 비었습니다.` : "",
    stayed.length ? `퇴사 취소: ${names(stayed)}이 계속 일하기로 했습니다.` : "",
    came.length ? `입사: ${names(came)}의 입사가 정해져 ${came.length}자리를 채웁니다.` : "",
    dropped.length ? `입사 취소: 입사하기로 한 ${dropped.length}명이 오지 않게 되었습니다.` : "",
    moved.length ? `이동: ${moved.map((m) => m.name).join(", ")} 옮겼거나 옮기기로 했습니다.` : "",
    now.need !== was.need ? `정원: 평일 정원이 ${was.need}명에서 ${now.need}명으로 바뀌었습니다.` : "",
  ].filter(Boolean);
}

/** 이만큼 모이기 전에는 비율로 말하지 않는다. */
const ENOUGH = 10;
/** 공고를 올리고 이만큼 지나도 비어 있으면 알린다. */
const LONG_DAYS = 7;
/** 이번 주에 살펴볼 점. 계산되는 사실만 적고 원인은 적지 않는다. */
function pointsOf(w: Workplace): ReportFacts["points"] {
  const open = openPlaces(w);
  const place = (list: typeof open) => list.map((p) => `${p.dept.name} ${p.shift.name}`).join(", ");
  const silent = w.applicants.filter((a) => !isConfirmed(a) && !a.outcome).length;
  const met = interviewsOf(w).filter(({ i }) => i.attended !== undefined);
  const absent = met.filter(({ i }) => !i.attended).length;
  const gaveUp = w.applicants.filter((a) => a.outcome?.result === "입사 포기").length;
  const late = undecided(w).filter((a) => daysSinceInterview(a, w.today) >= LATE_DAYS).length;
  const none = open.filter((p) => !fitsFor(w, { dept: p.dept.id, shift: p.shift.id }).people.length);
  const old = w.postings.filter((p) => !p.closedOn && daysBetween(p.postedOn, w.today) >= LONG_DAYS)
    .map((p) => ({ p, list: open.filter((o) => p.seats.some((s) => s.shift === o.shift.id && (!s.dept || s.dept === o.dept.id))) }))
    .filter((x) => x.list.length).sort((a, b) => a.p.postedOn.localeCompare(b.p.postedOn))[0];
  const most = Math.max(silent, absent, gaveUp);
  return [
    most > 0 && (most === silent
      ? { text: `지원부터 입사까지 가장 많이 멈춰 있는 곳은 조건 확인입니다. 지원자 ${w.applicants.length}명 중 ${silent}명의 답을 아직 받지 못했습니다.`, href: "/people" }
      : most === absent ? { text: `지원부터 입사까지 가장 많이 빠진 곳은 면접입니다. 면접일이 지난 ${met.length}명 중 ${absent}명이 오지 않았습니다.`, href: "/calendar" }
        : { text: `지원부터 입사까지 가장 많이 빠진 곳은 합격한 뒤입니다. ${gaveUp}명이 입사하지 않기로 했습니다.`, href: "/people" }),
    absent > 0 && most !== absent && { text: `면접일이 지난 ${met.length}명 중 ${absent}명이 오지 않았습니다. ${met.length >= ENOUGH ? `참석률은 ${Math.round(((met.length - absent) / met.length) * 100)}%입니다.` : "아직 면접이 적어 비율로 말하기는 이릅니다."}`, href: "/calendar" },
    old && { text: `공고를 올린 지 ${daysBetween(old.p.postedOn, w.today)}일이 지났지만 ${place(old.list)}의 사람이 아직 다 정해지지 않았습니다.`, href: "/postings" },
    none.length > 0 && { text: `${place(none)}에는 지금 바로 들어갈 수 있는 지원자가 없습니다.`, href: "/board" },
    late > 0 && { text: `면접을 보고 ${LATE_DAYS}일이 지나도록 결과를 정하지 않은 사람이 ${late}명입니다.`, href: "/today" },
  ].filter((x) => x !== false && x !== undefined);
}

/** 보고서의 결론 한 문장 */
export function conclusionOf({ gap, last }: Pick<ReportFacts, "gap" | "last">): string {
  const now = gap ? `빈자리는 ${gap}명입니다` : "빈자리가 없습니다";
  if (!last) return now;
  const diff = gap - last.gap;
  if (!diff) return gap ? `빈자리는 ${last.label}와 같은 ${gap}명입니다` : `${last.label}에 이어 빈자리가 없습니다`;
  return `빈자리가 ${last.label}보다 ${Math.abs(diff)}명 ${diff > 0 ? "늘어" : "줄어"} ${gap ? `${gap}명입니다` : "모두 채워집니다"}`;
}
