import { formatDay } from "./dates";
import { unreadCells } from "./import-roster";
import { LATE_DAYS, daysSinceInterview, undecided } from "./interview";
import { activeSwapOf, MATCH_STATUSES, matchApplicant, overHires, unclearItems } from "./matching";
import { messageLabel, toNotify, waitingFor, waitingMessages, wasAsked } from "./messages";
import { once, onceEach } from "./cache";
import { isDueAgain } from "./next-step";
import { dueHires, dueOf, missingPapers, payToApply, unpaidHires } from "./onboarding";
import { deptName, placeName } from "./department";
import { shiftName, shiftNames } from "./shift-name";
import type { Applicant, Workplace } from "./types";

export type Task = { id: string; group: string; name: string; /** 이름만으로는 누구인지 모르므로 함께 보여 준다. 지원자는 "약제부 지원", 직원은 "약제부" */ dept?: string; text: string; tag: string; href: string; action: string };

const MESSAGE_TEXT = {
  "면접 시간 제안": "면접 시간을 제안합니다", "면접 안내": "면접 시간과 장소를 안내합니다", "답 부탁": "일할 수 있는 시간과 조건을 묻습니다",
  "조건 다시 묻기": "다시 일할 수 있는지 묻습니다", "결과 안내": "면접 결과를 알립니다", "통화 부탁": "통화할 시간을 묻습니다", "다른 시간대 묻기": "다른 시간대도 되는지 묻습니다",
} as const;

const applied = (w: Workplace, a?: Pick<Applicant, "dept">) => a && (a.dept ? `${deptName(w.departments, a.dept)} 지원` : "부서 미정");
const canWork = (w: Workplace, a: Applicant) => (a.answers ? `${shiftNames(w.shifts, a.answers.shifts)} 가능` : "");

/** 명단에 올린 뒤 아직 묻지도 정하지도 않은 사람 */
export const isFresh = (a: Applicant, w: Workplace) =>
  !a.answers && !a.outcome && !a.interview && !a.later && !a.erased && !wasAsked(w, a.id) && !waitingFor(w, a.id);

export const PEOPLE_STATUSES = ["새 지원자", ...MATCH_STATUSES] as const;
/** 목록과 배치판에서 지원자를 나누는 이름 */
export const statusOf = onceEach((a: Applicant, w: Workplace): (typeof PEOPLE_STATUSES)[number] => (isFresh(a, w) ? "새 지원자" : matchApplicant(a, w).status));

/** 오늘 할 일. 기록에서 계산하므로 일을 끝내면 저절로 사라진다. */
export const tasksOf = (w: Workplace, role: "부소장" | "소장"): Task[] => (role === "소장" ? directorTasks(w) : deputyTasks(w));

const directorTasks = once((w): Task[] =>
  w.applicants.filter((a) => a.request?.status === "확인 요청").map((a) => ({
    id: `request-${a.id}`, group: "확인할 합격 의견", name: a.name, dept: applied(w, a), text: a.request!.reason,
    tag: `${placeName(w, a.request!.dept, a.request!.shift)} 근무`, href: `/review/${a.id}`, action: "결정",
  })));

const deputyTasks = once((w): Task[] => {
  const swaps = w.applicants.flatMap((a): Task[] => {
    if (a.outcome || a.waiting) return [];
    const c = activeSwapOf(a.id, w);
    const staff = w.staff.find((p) => p.id === c?.staffId)?.name;
    if (c?.status === "동의" || c?.status === "상담 원함") {
      return [{ id: `swap-${a.id}`, group: "자리 조정", name: a.name, dept: applied(w, a), tag: canWork(w, a), href: `/match/${a.id}`,
        text: c.status === "동의" ? `${staff} 님이 옮기는 데 동의했습니다` : `${staff} 님이 먼저 이야기하고 싶어 합니다`,
        action: c.status === "동의" ? "승인" : "내용 보기" }];
    }
    // 면접을 본 사람부터 자리를 맞춘다. 나머지는 배치판에서 하나씩 제안한다.
    if (!c && a.interview?.attended && matchApplicant(a, w).status === "자리 조정 필요") {
      return [{ id: `swap-${a.id}`, group: "자리 조정", name: a.name, dept: applied(w, a), tag: canWork(w, a), href: `/match/${a.id}`,
        text: "옮기고 싶어 하는 근무자가 있어 함께 배치할 수 있습니다", action: "결정" }];
    }
    return [];
  });
  // 합격이 정해진 뒤에도 자리가 맞을 때까지 챙긴다.
  const over = overHires(w);
  const places = w.hires.flatMap((h): Task[] => {
    const c = h.applicantId && !h.left ? activeSwapOf(h.applicantId, w) : undefined;
    const staff = w.staff.find((p) => p.id === c?.staffId)?.name;
    const text = c?.status === "동의" ? `${staff} 님이 동의했습니다. 옮기는 날을 정합니다` : c?.status === "상담 원함" ? `${staff} 님이 먼저 이야기하고 싶어 합니다`
      : !c && over.includes(h) ? "정원을 넘겨 합격했습니다. 누가 옮길지 정합니다" : "";
    return text ? [{ id: `swap-${h.applicantId}`, group: "자리 조정", name: h.name, dept: deptName(w.departments, h.dept), text, tag: `${shiftName(w.shifts, h.shift)} 근무`, href: `/match/${h.applicantId}`, action: c ? "내용 보기" : "결정" }] : [];
  });
  const blocked = new Set(swaps.map((t) => t.id));
  const rechecks = w.applicants.filter((a) => a.request?.status === "다시 확인").map((a): Task => ({
    id: `recheck-${a.id}`, group: "다시 확인할 합격 의견", name: a.name, dept: applied(w, a), text: a.trail?.[0]?.text ?? "", tag: "다시 확인",
    href: `/review/${a.id}`, action: "확인",
  }));
  const messages = waitingMessages(w).map((m): Task => ({
    id: m.id, group: "내 휴대폰으로 보낼 문자", name: m.name, dept: applied(w, w.applicants.find((a) => a.id === m.applicantId)), text: MESSAGE_TEXT[m.kind], tag: messageLabel(m.kind), href: `/messages?open=${m.id}`, action: "문자 보내기",
  }));
  const calls = w.applicants.filter((a) => unclearItems(a).length > 0).map((a): Task => ({
    id: `call-${a.id}`, group: "전화할 사람", name: a.name, dept: applied(w, a), text: `${unclearItems(a).join("과 ")} 답을 확인합니다`, tag: canWork(w, a),
    href: `/call/${a.id}`, action: "질문 보기",
  }));
  const late = undecided(w).filter((a) => daysSinceInterview(a, w.today) >= LATE_DAYS && !blocked.has(`swap-${a.id}`)).map((a): Task => ({
    id: `late-${a.id}`, group: "결정이 늦어진 지원자", name: a.name, dept: applied(w, a), text: a.review ? "면접 메모는 있고 결정 기록이 없습니다" : "면접 메모와 결정 기록이 없습니다",
    tag: `면접 후 ${daysSinceInterview(a, w.today)}일`, href: a.review ? `/review/${a.id}` : `/interview/${a.id}`, action: a.review ? "결정" : "메모",
  }));
  // 합격은 바로 알리고, 보류와 불합격은 면접이 모두 끝난 뒤 한 번에 알린다.
  const meeting = w.applicants.some((a) => a.interview && a.interview.attended === undefined && !a.outcome);
  const results = toNotify(w).filter((a) => a.outcome!.result === "합격" || !meeting);
  const notify: Task[] = results.length
    ? [{ id: "notify", group: "결과 안내", name: `${results.length}명`, text: "정해진 결과를 아직 알리지 않았습니다", tag: "면접 참석자", href: "/results", action: "문자 보기" }]
    : [];
  const hires = dueHires(w).map(({ h, step }): Task => ({
    id: `hire-${h.id}`, group: "입사와 30일", name: h.name, dept: deptName(w.departments, h.dept), tag: step.due ? `${formatDay(step.due)}까지` : "",
    text: step.step === "서류" ? `${missingPapers(h).join(", ")}이 필요합니다` : step.step.endsWith("째") ? `${step.step} 이야기를 나눌 때입니다` : `${step.step}이 남았습니다`,
    href: `/joining?who=${h.id}`, action: "열기",
  }));
  const pay = payToApply(w);
  const pays: Task[] = [
    ...(pay.length ? [{ id: "pay", group: "교육비", name: `${pay.length}명`, text: `${pay.map((h) => h.name).join(", ")} 님의 교육비를 급여와 함께 본사에 신청합니다`, tag: `${formatDay(pay.map((h) => dueOf(h, "교육비 신청")!).sort()[0])}까지`, href: `/joining?who=${pay[0].id}`, action: "신청" }] : []),
    ...unpaidHires(w).map((h): Task => ({ id: `unpaid-${h.id}`, group: "교육비", name: h.name, dept: deptName(w.departments, h.dept), text: "교육비를 못 받았다고 해 본사에 확인합니다", tag: `${formatDay(h.unpaid!.saidOn)}에 들음`, href: `/joining?who=${h.id}`, action: "열기" })),
  ];
  const fresh = w.applicants.filter((a) => isFresh(a, w));
  const newcomers: Task[] = fresh.length
    ? [{ id: "fresh", group: "새 지원자", name: `${fresh.length}명`, text: "질문을 보낼지, 면접을 제안할지, 보류할지 정합니다", tag: "처리 전", href: "/people?status=새+지원자", action: "목록 보기" }]
    : [];
  const again = w.applicants.flatMap((a): Task[] => {
    if (a.later && !a.outcome && a.later.from <= w.today) return [{ id: `later-${a.id}`, group: "면접 일정 다시 잡기", name: a.name, dept: applied(w, a), text: `일정을 바꾸고 싶다고 했습니다: ${a.later.wish}`, tag: `${formatDay(a.later.from)}부터`, href: `/people/${a.id}`, action: "일정 잡기" }];
    if (isDueAgain(a, w)) return [{ id: `again-${a.id}`, group: "다시 볼 지원자", name: a.name, dept: applied(w, a), text: `보류한 이유: ${a.outcome!.reason}`, tag: `${formatDay(a.outcome!.againOn!)}에 다시 보기로 함`, href: `/people/${a.id}`, action: "다시 보기" }];
    return [];
  });
  const unread = unreadCells(w).map(({ staff, day, raw }): Task => ({
    id: `roster-${staff.id}-${day}`, group: "근무표에서 읽지 못한 칸", name: staff.name, dept: deptName(w.departments, staff.dept), tag: raw, href: "/roster", action: "칸 채우기",
    text: `${formatDay(`${w.roster.month}-${String(day + 1).padStart(2, "0")}`)} 근무가 무엇인지 정합니다`,
  }));
  return [...rechecks, ...swaps, ...places, ...newcomers, ...again, ...messages, ...calls, ...late, ...notify, ...hires, ...pays, ...unread];
});

/** 이동 중에 바로 끝낼 수 있는 차례. 여기 없는 일은 그 뒤에 이어진다. */
const ON_THE_MOVE = ["전화할 사람", "내 휴대폰으로 보낼 문자", "결과 안내", "면접 일정 다시 잡기", "확인할 합격 의견", "다시 확인할 합격 의견", "결정이 늦어진 지원자", "다시 볼 지원자", "새 지원자", "입사와 30일"];
/** 여러 사람이나 표를 함께 보며 정하는 일. 휴대폰에서도 열 수 있지만 뒤에 둔다. */
const BETTER_ON_PC = ["자리 조정", "교육비", "근무표에서 읽지 못한 칸"];

/** 휴대폰에서 보일 차례. 일의 수는 그대로다. */
export function forPhone(tasks: Task[]): { now: Task[]; onPc: Task[] } {
  const turn = (t: Task) => { const n = ON_THE_MOVE.indexOf(t.group); return n < 0 ? ON_THE_MOVE.length : n; };
  return { now: tasks.filter((t) => !BETTER_ON_PC.includes(t.group)).toSorted((a, b) => turn(a) - turn(b)), onPc: tasks.filter((t) => BETTER_ON_PC.includes(t.group)) };
}
