import { interviewsOf, openSlots } from "@/domain/interview";
import { formatDay } from "@/domain/dates";
import { activeSwapOf, matchApplicant, swapDraft } from "@/domain/matching";
import { toNotify, waitingMessages } from "@/domain/messages";
import { defaultStart, dueOf, PHASES } from "@/domain/onboarding";
import { isFresh } from "@/domain/today";
import { type Applicant, type IsoDate, type OnboardingStep, type Workplace } from "@/domain/types";
import {
  accept, answerMove, approveSwap, askToMove, decline, draftMessage, eraseDue, hasSeat, leaveJob, saveCall,
  saveReview, saveTalk, sendMessages, settleTransfers, withPlannedMoves, setAttended, setPapers, setTraining, startHires, type Change, type Stamp,
} from "@/state/actions";
import { buildRoster } from "./saesol";
import { record } from "@/domain/history";

/**
 * 체험판의 날짜 넘기기. 가상 인물이 그동안 했을 일을 기록으로 채운다.
 * 사용자가 이미 정한 것은 바꾸지 않고, 비어 있는 곳만 채운다.
 */
export const SCENES: { to: IsoDate; title: string; text: string }[] = [
  { to: "2027-01-22", title: "면접이 모두 끝난 날", text: "결과를 알리고 지원 서류를 정리합니다" },
  { to: "2027-01-29", title: "새 사람을 교육하고 발령한 주", text: "교육 기간과 발령일, 주간 보고를 봅니다" },
  { to: "2027-02-08", title: "한 사람이 그만둔 뒤", text: "7일째 이야기와 그만둔 자리를 다시 채우는 화면을 봅니다" },
];
export const nextScene = (w: Workplace) => SCENES.find((s) => s.to > w.today);

const DEPUTY = "권이안 부소장";
const DIRECTOR = "도하진 소장";
const stamp = (day: IsoDate, time: string, who = DEPUTY): Stamp => ({ at: `${day} ${time}`, who });
const on = (w: Workplace, day: IsoDate): Workplace => settleTransfers({ ...w, today: day });
const byName = (w: Workplace, name: string) => w.applicants.find((a) => a.name === name);
const hireOf = (w: Workplace, name: string) => w.hires.find((h) => h.name === name);

/** 약속했지만 오지 않는 사람 */
const ABSENT = ["고은솔", "주하늬"];
type Verdict = { result: "합격" | "보류" | "불합격"; reason: string; trainOn?: IsoDate; startsOn?: IsoDate };
const VERDICT: Record<string, Verdict> = {
  윤가온: { result: "합격", reason: "늦은 시간 응대 경험이 있고 E 근무가 맞습니다.", trainOn: "2027-01-22" },
  서라온: { result: "합격", reason: "주말까지 가능하고 D 빈자리와 조건이 맞습니다.", trainOn: "2027-01-25" },
  문하람: { result: "합격", reason: "A 근무와 시작일이 맞고 하는 일을 잘 이해했습니다.", trainOn: "2027-02-01" },
  노다온: { result: "합격", reason: "야간 근무 경험이 1년 있고 매주 주말이 가능합니다.", trainOn: "2027-02-01", startsOn: "2027-02-10" },
  류새봄: { result: "합격", reason: "불만 고객 응대를 순서대로 설명했고 D 근무가 맞습니다." },
  차은결: { result: "합격", reason: "야간 출근에 문제가 없고 격주 주말이 가능합니다." },
  임도담: { result: "보류", reason: "D와 A 자리가 먼저 채워졌음" },
  강여름: { result: "보류", reason: "A 자리가 먼저 채워졌음" },
  정마루: { result: "보류", reason: "D 자리가 먼저 채워졌음" },
  하늘찬: { result: "보류", reason: "D 자리가 먼저 채워졌음" },
  민서우: { result: "보류", reason: "D 자리가 먼저 채워졌음" },
};
const FALLBACK: Verdict = { result: "불합격", reason: "근무 조건이 맞지 않음" };
/** 면접에서 들은 말. 없으면 짧은 메모를 쓴다. */
const MEMO: Record<string, string> = {
  하늘찬: "시설 안내를 1년 했다고 함. 길을 헷갈려 하는 손님을 직접 데려다줬다고 함. D 근무는 계속 가능.",
  노다온: "편의점 야간을 1년 했다고 함. 취한 손님은 말을 끊지 않고 들었다고 함. N 근무 계속 가능. 늦으면 미리 연락한다고 함.",
};

const each = <T,>(w: Workplace, list: T[], f: (x: T) => Change): Workplace => list.reduce((x, item) => f(item)(x), w);

function interviewsUntil(w: Workplace, last: IsoDate): Workplace {
  let x = w;
  // 통화로 남은 답을 확인한다.
  for (const [name, patch, memo] of [
    ["서라온", { canStartOn: "2027-01-25" }, "1월 25일부터 가능하다고 함"],
    ["차은결", { weekend: "격주" }, "격주면 괜찮다고 함. 차가 있어 밤에도 문제없음"],
  ] as const) {
    const a = byName(x, name);
    if (a?.answers && !a.outcome && (a.answers.canStartOn === null || a.answers.weekend === null)) x = saveCall(a.id, patch, memo, stamp("2027-01-14", "16:20"))(x);
  }
  // 시간을 정하지 못한 사람에게 빈 시간을 잡아 준다.
  const invite = [...["서라온", "차은결", "고은솔", "주하늬"].flatMap((n) => byName(x, n) ?? [])];
  const extra = x.applicants.find((a) => !a.interview && !a.later && !a.outcome && a.answers && !invite.includes(a) && matchApplicant(a, x).status === "바로 배치 가능" && a.answers.shifts.includes("A"));
  for (const a of [...invite, ...(extra ? [extra] : [])]) {
    const now = x.applicants.find((y) => y.id === a.id)!;
    const slot = openSlots(x, 1, "2027-01-19")[0];
    if (!now.interview && !now.later && !now.outcome && slot && slot.on <= last) {
      x = { ...x, applicants: x.applicants.map((y) => (y.id === a.id ? { ...y, interview: { ...slot, reply: "참석" } } : y)) };
    }
  }
  const absent = new Set([...ABSENT.flatMap((n) => byName(x, n)?.id ?? []), extra?.id]);
  for (const { a, i } of interviewsOf(x)) {
    if (i.attended !== undefined || i.on > last || a.outcome) continue;
    x = on(x, i.on);
    if (absent.has(a.id)) { x = setAttended(a.id, false, stamp(i.on, i.at))(x); continue; }
    x = setAttended(a.id, true, stamp(i.on, i.at))(x);
    if (!a.review) x = saveReview(a.id, reviewOf(a), stamp(i.on, "17:00"))(x);
  }
  return x;
}

function reviewOf(a: Applicant) {
  const memo = MEMO[a.name] ?? `지원서에 "${a.note}"이라고 적음. 하는 일을 설명한 뒤 이해함. ${a.answers?.weekend === "매주" ? "주말은 매주 가능" : "주말은 격주로 가능"}.`;
  const score = (n: number, why = "") => ({ score: n, why });
  return { memo, scores: { "고객 응대": score(3), "업무 이해": score(4), "근무 조건": score(4), "약속과 시간": score(3), "비슷한 경험": score(3) } };
}

function decideAll(w: Workplace, day: IsoDate): Workplace {
  let x = on(w, day);
  const order = Object.keys(VERDICT);
  const waiting = x.applicants
    .filter((a) => a.interview?.attended && !a.outcome)
    .sort((a, b) => (order.indexOf(a.name) + 1 || 99) - (order.indexOf(b.name) + 1 || 99));
  for (const { id } of waiting) {
    const a = x.applicants.find((y) => y.id === id)!;
    const v = VERDICT[a.name] ?? FALLBACK;
    if (v.result !== "합격") { x = decline(id, v.result, v.reason, stamp(day, "14:00"))(x); continue; }
    // 자리를 옮겨야 받을 수 있으면 가상 근무자가 동의한 것으로 한다.
    const m = matchApplicant(a, x);
    if (m.status === "자리 조정 필요" && !activeSwapOf(id, x)) x = askToMove({ applicantId: id, ...swapDraft(m.swaps[0]) })(x);
    const c = activeSwapOf(id, x);
    if (c && c.status !== "승인") x = approveSwap(c.id)(answerMove(c.id, "동의")(x));
    const shift = a.request?.shift ?? a.answers?.shifts.find((s) => hasSeat(x, id, s));
    x = shift && hasSeat(x, id, shift)
      ? accept(id, { shift, trainOn: v.trainOn, startsOn: v.startsOn ?? (v.trainOn ? defaultStart(v.trainOn, day) : null), reason: v.reason }, stamp(day, "14:00", DIRECTOR))(x)
      : decline(id, "보류", "자리가 먼저 채워졌음", stamp(day, "14:00"))(x);
  }
  return x;
}

const send = (day: IsoDate, time: string): Change => (w) => sendMessages(waitingMessages(w).map((m) => m.id), stamp(day, time))(w);
const notify = (names: string[] | null, day: IsoDate): Change => (w) => {
  const people = toNotify(w).filter((a) => !names || names.includes(a.name));
  const drafted = each(w, people, (a) => draftMessage(a.id, "결과 안내"));
  const ids = waitingMessages(drafted).filter((m) => m.kind === "결과 안내").map((m) => m.id);
  return sendMessages(ids, stamp(day, "16:30"))(drafted);
};
const finish = (w: Workplace, name: string, steps: readonly OnboardingStep[]): Workplace => {
  const h = hireOf(w, name);
  if (!h) return w;
  const done = { ...h.done };
  for (const s of steps) done[s] ??= w.today;
  return { ...w, hires: w.hires.map((y) => (y.id === h.id ? { ...y, done, papers: steps.includes("서류") ? ["등본", "사진", "통장사본"] : y.papers } : y)) };
};
const TRAINED = PHASES[0].steps;
const APPOINTED = PHASES[1].steps;

function toJan22(w: Workplace): Workplace {
  // 아직 연락하지 않은 새 지원자에게는 근무 조건을 물은 것으로 한다.
  const fresh = w.applicants.filter((a) => isFresh(a, w));
  let x = send("2027-01-14", "17:30")(each(w, fresh, (a) => draftMessage(a.id, "답 부탁")));
  x = { ...x, applicants: x.applicants.map((a) => (a.interview && !a.outcome && a.interview.attended === undefined ? { ...a, interview: { ...a.interview, reply: "참석" as const } } : a)) };
  x = interviewsUntil(x, "2027-01-20");
  x = finish(on(x, "2027-01-15"), "구해솔", TRAINED);
  x = startHires(on(x, "2027-01-18"));
  x = finish(x, "구해솔", APPOINTED);
  x = decideAll(x, "2027-01-20");
  x = notify(["윤가온", "서라온", "문하람", "노다온"], "2027-01-21")(on(x, "2027-01-21"));
  const talk = hireOf(x, "민아람");
  if (talk && !talk.done["30일째"]) x = saveTalk(talk.id, { step: "30일째", plan: "계속", note: "계속 일하고 싶다고 함" })(x);
  return eraseDue(on(x, "2027-01-22"));
}

function toJan29(w: Workplace): Workplace {
  let x = send("2027-01-22", "15:00")(w);
  x = notify(null, "2027-01-22")(x);
  x = finish(on(x, "2027-01-25"), "윤가온", TRAINED.slice(0, 2));
  x = on(x, "2027-01-26");
  x = finish(finish(x, "윤가온", ["고객사 등록"]), "서라온", ["위치 교육"]);
  // 통장사본을 아직 받지 못했다.
  const h = hireOf(x, "서라온");
  if (h && !h.papers.length) x = setPapers(h.id, ["등본", "사진"])(x);
  const talk = hireOf(x, "구해솔");
  if (talk && !talk.done["7일째"]) x = saveTalk(talk.id, { step: "7일째", plan: "계속", note: "점심 교대 시간이 헷갈린다고 함" })(x);
  x = finish(on(x, "2027-01-28"), "윤가온", TRAINED);
  x = startHires(on(x, "2027-01-29"));
  x = finish(x, "윤가온", APPOINTED);
  return eraseDue(x);
}

function toFeb8(w: Workplace): Workplace {
  let x = send("2027-01-29", "15:00")(w);
  x = notify(null, "2027-01-29")(x);
  x = finish(x, "서라온", TRAINED);
  x = on(x, "2027-02-01");
  for (const name of ["류새봄", "차은결"]) {
    const h = hireOf(x, name);
    if (h && !h.startsOn) x = setTraining(h.id, "2027-02-08")(x);
  }
  x = startHires(x);
  x = finish(x, "서라온", APPOINTED);
  // 1월 말에 급여와 함께 교육비를 신청했다.
  x = { ...x, hires: x.hires.map((h) => (dueOf(h, "교육비 신청") === "2027-01-29" && !h.done["교육비 신청"] ? { ...h, done: { ...h.done, "교육비 신청": "2027-01-29" } } : h)) };
  for (const name of ["문하람", "노다온"]) x = finish(on(x, "2027-02-05"), name, TRAINED);
  x = on(x, "2027-02-07");
  for (const [name, plan, note] of [
    ["윤가온", "계속", "마감 정리 순서를 더 알고 싶다고 함"], ["서라온", "그만두고 싶음", "출근 시간이 힘들다고 말함"], ["구해솔", "계속", "이제 익숙하다고 함"],
  ] as const) {
    const h = hireOf(x, name);
    const step = name === "구해솔" ? "14일째" : "7일째";
    if (h?.staffId && !h.done[step]) x = saveTalk(h.id, { step, plan, note })(x);
  }
  const leaving = hireOf(x, "서라온");
  if (leaving?.staffId && !leaving.left) x = leaveJob(leaving.id, "2027-02-07", "첫차 시간이 맞지 않음")(x);
  // 새 달 근무표를 올린 것으로 한다.
  x = withPlannedMoves({ ...x, roster: buildRoster(x.staff, "2027-02") });
  x = finish(startHires(on(x, "2027-02-08")), "문하람", APPOINTED);
  return eraseDue(x);
}

const PLAY: Record<string, (w: Workplace) => Workplace> = { "2027-01-22": toJan22, "2027-01-29": toJan29, "2027-02-08": toFeb8 };

/** 다음 장면까지 하나씩 넘긴다. */
export const advanceTo = (to: IsoDate): Change => (w) =>
  SCENES.filter((s) => s.to > w.today && s.to <= to).reduce((x, s) => {
    const next = PLAY[s.to](x);
    return record(x, next, { at: `${s.to} 09:00`, who: "체험판", kind: "입사", text: `${formatDay(s.to)}로 날짜를 넘김` }, true);
  }, w);

