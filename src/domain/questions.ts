import { addDays, formatHour, formatHours } from "./dates";
import type { Answers, Workplace } from "./types";

export type Option = { value: string; label: string; sub?: string };
export type Question = { key: keyof Draft; short: string; title: string; help: string; many: boolean; options: Option[] };
/** 질문마다 고른 값. 보내기 전까지는 화면에만 있다. */
export type Draft = Record<"shifts" | "weekend" | "reach" | "start" | "experience", string[]>;

const FRIENDLY: Record<string, string> = { D: "아침부터", A: "낮에", E: "오후부터 밤까지", N: "밤새" };
/** 모두 올 수 있다는 답. 시간대 id와 겹치지 않는 값이다. */
const ALL = "all";
const STARTS = [
  { value: "now", label: "바로 가능해요", days: 0 },
  { value: "two-weeks", label: "2주 안에", days: 14 },
  { value: "month", label: "한 달 안에", days: 31 },
  { value: "later", label: "한 달 뒤부터", days: 32 },
];

export function buildQuestions(w: Workplace, draft: Draft): Question[] {
  const chosen = w.shifts.filter((s) => draft.shifts.includes(s.id));
  return [
    {
      key: "shifts", short: "시간대", many: true,
      title: "언제 일할 수 있나요?", help: "가능한 시간을 모두 골라 주세요.",
      options: w.shifts.map((s) => ({ value: s.id, label: FRIENDLY[s.id] ?? s.name, sub: formatHours(s) })),
    },
    {
      key: "weekend", short: "주말", many: false,
      title: "주말에도 일할 수 있나요?", help: "토요일이나 일요일 근무를 말합니다.",
      options: [
        { value: "매주", label: "매주 가능해요" },
        { value: "격주", label: "격주로 가능해요" },
        { value: "평일만", label: "평일만 가능해요" },
      ],
    },
    {
      key: "reach", short: "출근", many: true,
      title: "고른 시간에 맞춰 올 수 있나요?", help: "평소 이동하는 방법으로 생각해 주세요. 사는 곳은 묻지 않습니다.",
      options: [
        { value: ALL, label: "모두 올 수 있어요" },
        ...chosen.map((s) => ({ value: s.id, label: `${formatHour(s.start)}까지는 어려워요` })),
      ],
    },
    {
      key: "start", short: "시작일", many: false,
      title: "언제부터 일할 수 있나요?", help: "대략적인 날짜여도 괜찮습니다.", options: STARTS,
    },
    {
      key: "experience", short: "경험", many: false,
      title: "비슷한 일을 해 본 적이 있나요?", help: "처음이어도 괜찮습니다. 교육을 받고 시작합니다.",
      options: [
        { value: "1년 이상", label: "1년 넘게 해 봤어요" },
        { value: "1년 미만", label: "1년 안쪽으로 해 봤어요" },
        { value: "처음", label: "처음이에요" },
      ],
    },
  ];
}

export function toggleAnswer(draft: Draft, q: Question, value: string): Draft {
  const had = draft[q.key].includes(value);
  const next = !q.many ? [value]
    : q.key === "reach" && value === ALL ? [ALL]
    : had ? draft[q.key].filter((v) => v !== value)
    : [...draft[q.key].filter((v) => v !== ALL), value];
  // 시간대를 바꾸면 그 시간대로 답한 출근 답을 다시 묻는다.
  return { ...draft, [q.key]: next, ...(q.key === "shifts" ? { reach: [] } : {}) };
}

const startDate = (w: Workplace, days: number) =>
  // "한 달 안"은 충원 기한 안으로, "한 달 뒤"는 기한 뒤로 본다.
  days === 31 ? w.startBy : days === 32 ? addDays(w.startBy, 1) : addDays(w.today, days);

export function toAnswers(draft: Draft, w: Workplace): Answers {
  return {
    shifts: w.shifts.filter((s) => draft.shifts.includes(s.id)).map((s) => s.id),
    cannotReach: draft.reach.filter((v) => v !== ALL),
    weekend: draft.weekend[0] as Answers["weekend"],
    canStartOn: startDate(w, STARTS.find((s) => s.value === draft.start[0])!.days),
    experience: draft.experience[0] as Answers["experience"],
  };
}

/** 이미 답한 사람이 고칠 때 처음 값을 채운다. 확인이 필요한 답은 비워 다시 고르게 한다. */
export function toDraft(a: Answers | null, w: Workplace): Draft {
  if (!a) return { shifts: [], weekend: [], reach: [], start: [], experience: [] };
  const start = a.canStartOn && (STARTS.find((s) => a.canStartOn! <= startDate(w, s.days)) ?? STARTS[3]);
  return {
    shifts: a.shifts,
    weekend: a.weekend ? [a.weekend] : [],
    reach: a.cannotReach.length ? a.cannotReach : [ALL],
    start: start ? [start.value] : [],
    experience: [a.experience],
  };
}

export function summarize(questions: Question[], draft: Draft): [string, string][] {
  return questions.map((q) => [
    q.short,
    q.options.filter((o) => draft[q.key].includes(o.value)).map((o) => o.sub ?? o.label).join(", "),
  ]);
}
