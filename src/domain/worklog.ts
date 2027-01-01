import { formatDay } from "./dates";
import { placeName } from "./department";
import { interviewsOf, nextWorkday } from "./interview";
import { ONBOARDING_STEPS, type IsoDate, type WorkLog, type WorkRow, type Workplace } from "./types";
import { trainingDays, trainingOf } from "./onboarding";
import { countDay, countSeats, totalGap } from "./seats";
import { splitSentences } from "./memo";

/**
 * 업무일지의 항목과 순서. 실제로 쓰는 양식의 항목이 정해지면 여기만 바꾼다.
 * words는 AI를 쓰지 못할 때 메모의 문장을 넣을 항목을 고르는 말이다. 위에서부터 먼저 맞는 항목에 넣는다.
 */
export const WORK_SECTIONS = ["근무 인원", "채용", "입사와 교육", "퇴사와 이동", "업무 내용", "민원과 사고", "특이사항", "예정 업무"] as const;
export type WorkSection = (typeof WORK_SECTIONS)[number];
const WORDS: [WorkSection, RegExp][] = [
  ["민원과 사고", /민원|불만|항의|사고|다침|다쳤|넘어|낙상|분실|파손/],
  ["예정 업무", /내일|모레|다음 ?주|예정|하기로/],
  ["근무 인원", /결근|지각|조퇴|병가|연차|휴가|대체 ?근무|대근/],
  ["채용", /지원자|면접|채용|공고/],
  ["입사와 교육", /교육|입사|발령|신입/],
  ["퇴사와 이동", /퇴사|부서 ?이동|그만두/],
];
const OTHER: WorkSection = "업무 내용";

type Fact = Pick<WorkRow, "id" | "section" | "text">;

/** 그날 Welcru에 남은 기록. 숫자와 이름은 모두 여기서 나오고 AI는 손대지 않는다. 합격하지 않은 지원자의 이름, 퇴사와 이동의 사유는 넣지 않는다. */
export function workFacts(w: Workplace, on: IsoDate): Fact[] {
  const facts: Fact[] = [];
  const add = (section: WorkSection, id: string, text: string | false | undefined) => { if (text) facts.push({ id, section, text }); };
  const names = (list: { name: string }[]) => list.map((x) => `${x.name} 님`).join(", ");

  // 근무표는 한 달치만 있다. 다른 달의 날짜는 인원을 적지 않는다.
  const crew = (on.startsWith(w.roster.month) ? w.shifts : []).map((s) => ({ s, ...countDay(w, s, on) })).filter((c) => c.have || c.need);
  if (crew.some((c) => c.have)) {
    add("근무 인원", "crew", `근무표 기준 ${crew.reduce((n, c) => n + c.have, 0)}명 근무 (${crew.map((c) => `${c.s.name} ${c.have}명`).join(", ")})`);
    const short = crew.filter((c) => c.gap);
    add("근무 인원", "short", short.length > 0 && `정원보다 부족한 시간대: ${short.map((c) => `${c.s.name} ${c.gap}명`).join(", ")}`);
  }
  if (on === w.today) {
    const open = w.departments.map((d) => ({ d, gap: totalGap(countSeats(w, {}, d.id)) })).filter((x) => x.gap);
    add("근무 인원", "gap", open.length > 0 && `퇴사와 입사 예정을 반영한 빈자리 ${open.reduce((n, x) => n + x.gap, 0)}명 (${open.map((x) => `${x.d.name} ${x.gap}명`).join(", ")})`);
  }

  for (const p of w.postings) {
    if (p.postedOn === on) add("채용", `posted-${p.id}`, `채용 공고 올림: ${p.name}`);
    if (p.closedOn === on) add("채용", `closed-${p.id}`, `채용 공고 마감: ${p.name}`);
  }
  const added = w.log.filter((e) => !e.undone && e.at.startsWith(on)).reduce((n, e) => n + Number(/지원자 (\d+)명을 추가/.exec(e.text)?.[1] ?? 0), 0);
  add("채용", "added", added > 0 && `새 지원자 ${added}명을 명단에 올림`);
  const meets = interviewsOf(w).filter(({ i }) => i.on === on);
  const [came, absent, left] = [true, false, undefined].map((v) => meets.filter(({ i }) => i.attended === v).length);
  add("채용", "interviews", meets.length > 0 && (left === meets.length ? `면접 ${meets.length}명 예정` : `면접 ${meets.length}명 중 ${came}명 참석${absent ? `, ${absent}명 불참` : ""}${left ? `, ${left}명은 참석 여부 기록 전` : ""}`));
  const decided = w.applicants.filter((a) => a.outcome?.on === on);
  for (const a of decided.filter((x) => x.outcome!.result === "합격" && !x.erased)) {
    const h = w.hires.find((x) => x.applicantId === a.id);
    const from = h && trainingOf(h)?.from;
    add("채용", `hired-${a.id}`, `${a.name} 님 합격${h ? ` (${placeName(w, h.dept, h.shift)}${from ? `, ${formatDay(from)} 교육 시작` : ", 교육 날짜 미정"})` : ""}`);
  }
  const rest = (["보류", "불합격", "지원 취소", "입사 포기"] as const).map((r) => ({ r, n: decided.filter((a) => a.outcome!.result === r).length })).filter((x) => x.n);
  add("채용", "decided", rest.length > 0 && `결과를 정한 지원자: ${rest.map((x) => `${x.r} ${x.n}명`).join(", ")}`);
  const asked = on === w.today ? w.applicants.filter((a) => a.request?.status === "확인 요청").length : 0;
  add("채용", "asked", asked > 0 && `합격 승인을 기다리는 지원자 ${asked}명`);
  const sent = w.messages.filter((m) => m.sentAt?.startsWith(on)).length;
  add("채용", "sent", sent > 0 && `지원자에게 문자 ${sent}건 보냄`);

  for (const h of w.hires) {
    const day = h.left && h.left.lastDay < on ? -1 : trainingDays(h).indexOf(on);
    const done = ONBOARDING_STEPS.filter((s) => h.done[s] === on).map((s) => (s.endsWith("째") ? `발령 ${s} 면담` : s === "서류" ? "서류 받음" : s));
    const parts = [day >= 0 && `교육 ${day + 1}일째`, h.startsOn === on && (!h.left || h.left.lastDay >= on) && `${placeName(w, h.dept, h.shift)} 발령`, done.length > 0 && `${done.join(", ")} 완료`.replace("받음 완료", "받음")].filter(Boolean);
    add("입사와 교육", `hire-${h.id}`, parts.length > 0 && `${h.name} 님 ${parts.join(", ")}`);
  }

  for (const p of w.staff) {
    if (p.lastDay === on) add("퇴사와 이동", `last-${p.id}`, `${p.name} 님 마지막 근무 (${placeName(w, p.dept, p.shift)})`);
    for (const t of p.transfers ?? []) if (t.on === on && (t.done || on >= w.today)) add("퇴사와 이동", `move-${t.id}`, `${p.name} 님 ${t.fromName}에서 ${t.toName}로 이동`);
  }

  // 금요일이면 주말과 월요일까지 함께 적는다.
  const until = nextWorkday(on);
  const soon = (d?: IsoDate | null) => Boolean(d && d > on && d <= until);
  const plans: { d: IsoDate; id: string; text: string }[] = [];
  const plan = (d: IsoDate, id: string, text: string) => plans.push({ d, id: `next-${id}`, text: `${formatDay(d)} ${text}` });
  for (const [d, list] of Map.groupBy(interviewsOf(w).filter(({ i }) => soon(i.on)), ({ i }) => i.on)) plan(d, `meet-${d}`, `면접 ${list.length}명`);
  const coming = (key: string, what: string, dateOf: (h: Workplace["hires"][number]) => IsoDate | null | undefined) => {
    for (const [d, list] of Map.groupBy(w.hires.filter((h) => !h.left && soon(dateOf(h))), (h) => dateOf(h)!)) plan(d, `${key}-${d}`, `${names(list)} ${what}`);
  };
  coming("train", "교육 시작", (h) => trainingOf(h)?.from);
  coming("start", "발령", (h) => h.startsOn);
  for (const p of w.staff) {
    if (soon(p.lastDay)) plan(p.lastDay!, `last-${p.id}`, `${p.name} 님 마지막 근무`);
    for (const t of p.transfers ?? []) if (soon(t.on)) plan(t.on, `move-${t.id}`, `${p.name} 님 ${t.toName}로 이동`);
  }
  for (const x of plans.toSorted((a, b) => a.d.localeCompare(b.d))) add("예정 업무", x.id, x.text);
  return facts;
}

const orderOf = (r: Pick<WorkRow, "section">) => { const i = (WORK_SECTIONS as readonly string[]).indexOf(r.section); return i < 0 ? WORK_SECTIONS.length : i; };
/** 항목 순서로 놓는다. 같은 항목 안의 순서는 그대로다. */
export const sortRows = <T extends Pick<WorkRow, "section">>(rows: T[]): T[] => rows.toSorted((a, b) => orderOf(a) - orderOf(b));

/** 지금 기록을 초안에 맞춘다. 사람이 고친 줄과 지운 줄, 메모에서 온 줄은 그대로 두고 기록에서 온 줄만 새로 쓴다. */
export function withFacts(rows: WorkRow[], removed: string[], facts: Fact[]): WorkRow[] {
  const now = new Map(facts.map((f) => [f.id, f]));
  const touched = (r: WorkRow) => r.text !== r.base;
  const kept = rows.flatMap((r) => {
    if (r.base === undefined || touched(r)) return [r];
    const f = now.get(r.id);
    return f ? [{ ...r, text: f.text, base: f.text }] : [];
  });
  const has = new Set([...kept.map((r) => r.id), ...removed]);
  return sortRows([...kept, ...facts.filter((f) => !has.has(f.id)).map((f) => ({ ...f, base: f.text }))]);
}
export const newWorkLog = (w: Workplace, on: IsoDate): Omit<WorkLog, "savedAt"> => ({ id: `worklog-${on}`, on, memo: "", removed: [], rows: withFacts([], [], workFacts(w, on)) });
/** 다음에 더할 줄의 id */
export const nextRowId = (rows: WorkRow[]) => `row-${Math.max(0, ...rows.map((r) => Number(/^row-(\d+)$/.exec(r.id)?.[1] ?? 0))) + 1}`;

export type MemoRow = { section: string; text: string; from: string };
/** AI 없이 메모의 문장을 그대로 두고 항목만 정한다. */
export const sortWorkMemo = (memo: string): MemoRow[] =>
  splitSentences(memo).map((from) => ({ section: WORDS.find(([, re]) => re.test(from))?.[0] ?? OTHER, text: from.replace(/\.$/, ""), from }));

const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const numbers = (s: string): string[] => s.match(/\d+/g) ?? [];

/**
 * AI가 정리한 줄을 메모와 견준다. 메모에 없는 글을 근거로 댄 줄은 버리고, 메모에 없는 숫자나 사람 이름이 들어간 줄은 메모의 글로 되돌린다.
 * AI가 빠뜨린 문장은 그대로 더한다.
 */
export function acceptAiRows(memo: string, rows: MemoRow[], people: string[]): MemoRow[] {
  const whole = flat(memo);
  let left = whole;
  const kept = rows.flatMap((r): MemoRow[] => {
    const from = flat(r.from);
    const text = flat(r.text);
    if (!from || !text || !whole.includes(from)) return [];
    left = left.replace(from, "\n");
    const invented = numbers(text).some((n) => !numbers(from).includes(n)) || people.some((p) => text.includes(p) && !from.includes(p));
    return [{ section: (WORK_SECTIONS as readonly string[]).includes(r.section) ? r.section : OTHER, text: invented ? from : text, from }];
  });
  if (!kept.length) return sortWorkMemo(memo);
  return [...kept, ...sortWorkMemo(left).filter((r) => r.from.replace(/[^가-힣a-z\d]/gi, "").length > 3)];
}
/** 메모에서 나온 줄을 초안에 더한다. */
export const addMemoRows = (rows: WorkRow[], more: MemoRow[]): WorkRow[] =>
  sortRows(more.reduce<WorkRow[]>((all, m) => [...all, { id: nextRowId(all), ...m }], rows));

const cell = (s: string) => {
  // =나 -로 시작하는 글은 엑셀이 계산식으로 읽는다.
  const text = flat(s).replace(/^[-=+@•·*\s]+/, "");
  return text.includes('"') ? `"${text.replaceAll('"', '""')}"` : text;
};
/** 엑셀에 붙이면 항목과 내용이 두 칸으로 나뉘는 글. 빈 줄은 뺀다. */
export const workSheetText = (rows: WorkRow[]) => sortRows(rows).filter((r) => cell(r.text)).map((r) => `${cell(r.section)}\t${cell(r.text)}`).join("\n");
