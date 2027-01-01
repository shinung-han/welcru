import { shiftsOf } from "@/domain/department";
import { saesol } from "@/data/saesol";
import { EMPTY_REPLY, type ReplyDraft } from "@/domain/read-reply";
import type { Shift } from "@/domain/types";
import type { Case } from "./cases";

export const TODAY = "2027-01-14";
export const FIELDS = ["시간", "출근", "주말", "시작", "경험", "보관"] as const;
export type Field = (typeof FIELDS)[number];
/** 맞음, 틀린 값을 채움, 답이 있는데 비워 둠. 틀린 값은 사람이 놓치기 쉬워 비워 둔 것보다 나쁘다. */
export type Mark = "맞음" | "잘못 채움" | "비워 둠";

export function shiftsFor(c: Case): Shift[] {
  const dept = saesol.departments.find((d) => d.name === c.dept);
  if (!dept) throw new Error(`${c.id}: 없는 부서입니다. (${c.dept})`);
  return shiftsOf(saesol, dept.id);
}

const ids = (names: string, c: Case) => names.split(/[\s,]+/).filter(Boolean).map((n) => {
  const s = shiftsFor(c).find((x) => x.name === n);
  if (!s) throw new Error(`${c.id}: ${c.dept}에 없는 시간대입니다. (${n})`);
  return s.id;
});

export const answerOf = (c: Case): ReplyDraft => ({
  ...EMPTY_REPLY,
  shifts: ids(c.want.시간 ?? "", c),
  cannotReach: c.want.출근 === undefined ? null : c.want.출근 === "가능" ? [] : ids(c.want.출근, c),
  weekend: c.want.주말 ?? null,
  canStartOn: c.want.시작 ?? null,
  experience: c.want.경험 ?? null,
  keepConsent: c.want.보관 === undefined ? null : c.want.보관 === "괜찮음",
});

/** 견주고 보여 주기 위한 글. null은 확인 필요다. */
export function show(d: ReplyDraft, f: Field): string | null {
  if (f === "시간") return d.shifts.length ? d.shifts.toSorted().join(" ") : null;
  // 시간대를 못 찾았으면 화면에 출근 항목이 나오지 않는다.
  if (f === "출근") return !d.shifts.length || d.cannotReach === null ? null : d.cannotReach.length ? `${d.cannotReach.toSorted().join(" ")} 어려움` : "가능";
  if (f === "주말") return d.weekend;
  if (f === "시작") return d.canStartOn;
  if (f === "경험") return d.experience;
  return d.keepConsent === null ? null : d.keepConsent ? "괜찮음" : "원하지 않음";
}

export const markOf = (want: string | null, got: string | null): Mark => (want === got ? "맞음" : got === null ? "비워 둠" : "잘못 채움");

/** 한 답장의 채점 */
export const gradeCase = (c: Case, got: ReplyDraft) => FIELDS.map((field) => {
  const [want, read] = [show(answerOf(c), field), show(got, field)];
  return { field, want, got: read, mark: markOf(want, read) };
});
export type Graded = { c: Case; marks: ReturnType<typeof gradeCase> | null };

type Tally = Record<Mark, number>;
export type Summary = {
  name: string;
  count: number;
  /** AI가 답하지 못한 답장. 맞힌 비율에는 넣지 않는다. */
  failed: number;
  /** 여섯 항목이 모두 맞은 답장 */
  exact: number;
  fields: Record<Field, Tally>;
  /** 확인 필요가 정답인 칸과, 그중 비워 둔 칸 */
  unsure: number;
  keptUnsure: number;
  kinds: Record<string, { count: number; exact: number }>;
};

export function summarize(name: string, list: Graded[]): Summary {
  const read = list.filter((g) => g.marks !== null);
  const s: Summary = {
    name, count: list.length, failed: list.length - read.length, exact: 0, unsure: 0, keptUnsure: 0, kinds: {},
    fields: Object.fromEntries(FIELDS.map((f) => [f, { 맞음: 0, "잘못 채움": 0, "비워 둠": 0 }])) as Record<Field, Tally>,
  };
  for (const { c, marks } of read) {
    const all = marks!.every((m) => m.mark === "맞음");
    const kind = (s.kinds[c.kind] ??= { count: 0, exact: 0 });
    kind.count++;
    if (all) { s.exact++; kind.exact++; }
    for (const m of marks!) {
      s.fields[m.field][m.mark]++;
      if (m.want === null) { s.unsure++; if (m.got === null) s.keptUnsure++; }
    }
  }
  return s;
}
export const totalOf = (s: Summary): Tally => FIELDS.reduce((t, f) => ({ 맞음: t.맞음 + s.fields[f].맞음, "잘못 채움": t["잘못 채움"] + s.fields[f]["잘못 채움"], "비워 둠": t["비워 둠"] + s.fields[f]["비워 둠"] }), { 맞음: 0, "잘못 채움": 0, "비워 둠": 0 });
