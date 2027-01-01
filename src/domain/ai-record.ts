import { formatDay } from "./dates";
import { shiftNames } from "./shift-name";
import { splitAnswers, type ReplyDraft } from "./read-reply";
import type { AiFix, AiRead, Shift, Workplace } from "./types";

const EMPTY = "비워 둠";
/** 답장의 항목. no는 질문 번호, word는 번호가 없는 답장에서 그 항목을 말한 구절을 찾는 낱말이다. */
const FIELDS: { key: keyof ReplyDraft; label: string; no: number; word: RegExp }[] = [
  { key: "shifts", label: "일할 수 있는 시간", no: 1, word: /근무|시간|데이|이브닝|나이트|오전|오후|아침|낮|저녁|밤|\d\s*시|(^|[^A-Za-z])[A-Za-z]\d?(?![A-Za-z])/ },
  { key: "cannotReach", label: "맞춰 출근", no: 3, word: /출근|맞춰|맞출|차가|버스|도착|\d\s*시까지/ },
  { key: "weekend", label: "주말 근무", no: 2, word: /주말|토요일|일요일|평일|격주/ },
  { key: "canStartOn", label: "시작할 수 있는 날", no: 4, word: /\d\s*[월일/]|바로|부터|다음\s?주|내일|시작/ },
  { key: "experience", label: "일한 기간", no: 5, word: /\d\s*(년|개월|달)|처음|경력|경험|일했/ },
  { key: "keepConsent", label: "연락처 보관", no: 6, word: /연락|보관|번호|지워/ },
];

function valueText(d: ReplyDraft, key: keyof ReplyDraft, shifts: Shift[]): string {
  if (key === "shifts") return d.shifts.length ? shiftNames(shifts, shifts.filter((s) => d.shifts.includes(s.id)).map((s) => s.id)) : EMPTY;
  if (key === "cannotReach") return d.cannotReach === null ? EMPTY : d.cannotReach.length ? `${shiftNames(shifts, d.cannotReach.toSorted())} 어려움` : "모두 올 수 있음";
  if (key === "canStartOn") return d.canStartOn ? formatDay(d.canStartOn) : EMPTY;
  if (key === "keepConsent") return d.keepConsent === null ? EMPTY : d.keepConsent ? "괜찮음" : "원하지 않음";
  return d[key] ?? EMPTY;
}

const SAID_MAX = 60;
/** 이름, 전화번호, 메일 주소를 가린다. */
export const hidePersonal = (text: string, name: string) =>
  [name, name.slice(1)].filter((n) => n.length > 1).reduce((t, n) => t.replaceAll(n, "○○"), text)
    .replace(/[\w.+-]+@[\w.-]+/g, "(메일)").replace(/\d[\d\s.-]{5,}\d/g, (m) => (m.replace(/\D/g, "").length >= 7 ? "(번호)" : m));

/** 답장에서 그 항목에 해당하는 짧은 구절. 찾지 못하면 남기지 않는다. */
function saidAbout(text: string, f: (typeof FIELDS)[number], name: string): string | undefined {
  const numbered = splitAnswers(text);
  const part = numbered ? numbered[f.no] : text.split(/[\n.!?~]+/).find((t) => f.word.test(t));
  const said = part && hidePersonal(part.replace(/\s+/g, " ").trim(), name);
  return said ? (said.length > SAID_MAX ? `${said.slice(0, SAID_MAX)}…` : said) : undefined;
}

/** AI가 채운 값과 사람이 저장한 값이 다른 항목. 시간대를 빼서 함께 사라진 출근 답은 고친 것으로 보지 않는다. */
export function fixesOf(ai: ReplyDraft, person: ReplyDraft, text: string, shifts: Shift[], name: string): AiFix[] {
  const read = { ...ai, cannotReach: ai.cannotReach && ai.cannotReach.filter((id) => person.shifts.includes(id)) };
  return FIELDS.flatMap((f) => {
    const [was, now] = [valueText(read, f.key, shifts), valueText(person, f.key, shifts)];
    const said = saidAbout(text, f, name);
    return was === now ? [] : [{ field: f.label, ai: was, person: now, ...(said ? { said } : {}) }];
  });
}

/** 비워 둔 칸은 AI가 모른다고 한 것이라, 틀린 값으로 채운 것과 나눠 본다. */
export const leftEmpty = (x: AiFix) => x.ai === EMPTY;

export type FixGroup = { field: string; list: { id: string; on: string; fix: AiFix }[] };
/** 항목별로 모아 많이 고친 것부터 */
export function fixGroups(reads: AiRead[], empty: boolean): FixGroup[] {
  return FIELDS.map(({ label }) => ({
    field: label,
    list: reads.flatMap((r) => r.fixes.filter((x) => x.field === label && leftEmpty(x) === empty).map((fix) => ({ id: r.id, on: r.on, fix }))),
  })).filter((g) => g.list.length).sort((a, b) => b.list.length - a.list.length);
}

/** 지원자 정보를 지울 때 답장에서 옮겨 둔 구절과 누구였는지도 지운다. 무엇을 무엇으로 고쳤는지는 남는다. */
export const forgetReads = (reads: Workplace["aiReads"], applicantIds: string[]): Workplace["aiReads"] =>
  reads.map((r) => (r.applicantId && applicantIds.includes(r.applicantId) ? { id: r.id, on: r.on, fixes: r.fixes.map(({ field, ai, person }) => ({ field, ai, person })) } : r));

export const fixesText = (reads: AiRead[]) =>
  [["날짜", "항목", "AI가 적은 값", "고친 값", "답장의 말"], ...reads.flatMap((r) => r.fixes.map((x) => [r.on, x.field, x.ai, x.person, x.said ?? ""]))].map((row) => row.join("\t")).join("\n");
