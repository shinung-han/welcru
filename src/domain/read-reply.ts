import { addDays, isDate, mondayOf } from "./dates";
import type { Answers, IsoDate, Shift, ShiftId } from "./types";

/** 답장에서 찾은 조건. null은 찾지 못해 사람이 골라야 한다는 뜻이다. */
export type ReplyDraft = {
  shifts: ShiftId[];
  cannotReach: ShiftId[] | null;
  weekend: Answers["weekend"];
  canStartOn: IsoDate | null;
  experience: Answers["experience"];
  keepConsent: boolean | null;
};
export const EMPTY_REPLY: ReplyDraft = { shifts: [], cannotReach: null, weekend: null, canStartOn: null, experience: null, keepConsent: null };

const NO = /안\s?(돼|되|됩)|못|어렵|어려|힘들|불가|아니|싫/;
const YES = /네|예|넵|가능|괜찮|좋|동의|문제\s?없|올 수|맞출 수|됩니다|돼요|되어요/;

/** "1. … 2. …"처럼 번호를 붙인 답을 질문별로 나눈다. 번호가 셋보다 적으면 나누지 않는다. */
export function splitAnswers(text: string): Record<number, string> | null {
  const parts = [...text.matchAll(/(?:^|[\s,])([1-6])\s*[.):번]\s*([\s\S]*?)(?=[\s,][1-6]\s*[.):번]\s*\D|$)/g)];
  return parts.length < 3 ? null : Object.fromEntries(parts.map((m) => [Number(m[1]), m[2].trim()]));
}

function findDate(text: string, today: IsoDate): IsoDate | null {
  const m = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/) ?? text.match(/(?:^|[^\d:])(\d{1,2})[/.](\d{1,2})(?!\d)/);
  if (m) {
    const day = `-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    const year = Number(today.slice(0, 4));
    const found = `${year}${day}` < today ? `${year + 1}${day}` : `${year}${day}`;
    return isDate(found) ? found : null;
  }
  if (/바로|즉시|당장|언제든/.test(text)) return today;
  if (/내일/.test(text)) return addDays(today, 1);
  if (/다음\s?주/.test(text)) return addDays(mondayOf(today), 7);
  const weeks = text.match(/([1-4])\s*주\s*(뒤|후|안)/);
  return weeks ? addDays(today, Number(weeks[1]) * 7) : null;
}

const hasName = (text: string, name: string) => new RegExp(`(^|[^A-Za-z가-힣])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i").test(text);

/** AI 없이 정해 둔 낱말로 읽는다. 뜻이 분명하지 않으면 비워 둔다. */
export function readReply(text: string, shifts: Shift[], today: IsoDate): ReplyDraft {
  const part = splitAnswers(text);
  const of = (n: number) => (part ? part[n] ?? "" : text);
  const named = (t: string) => shifts.filter((s) => hasName(t, s.name)).map((s) => s.id);
  // 어렵다고 한 시간대가 섞인 구절은 뺀다.
  const can = of(1).split(/[,.\n]|고 /).filter((t) => !NO.test(t)).join(", ");
  const picked = part && !named(can).length && /모두|전부|다 (가능|괜찮|돼|됩)|아무/.test(can) ? shifts.map((s) => s.id) : named(can);
  const reach = part ? of(3) : "";
  const late = named(reach).filter((id) => picked.includes(id));
  const week = of(2);
  const months = of(5).match(/(\d+)\s*(개월|달)/);
  return {
    shifts: picked,
    cannotReach: !reach ? null : NO.test(reach) ? (late.length ? late : picked.length === 1 ? picked : null) : YES.test(reach) ? [] : null,
    weekend: /격주|번갈아/.test(week) ? "격주" : /평일만|주말.{0,6}(안|못|어렵|어려|힘들|불가)/.test(week) ? "평일만" : /매주/.test(week) ? "매주" : null,
    canStartOn: findDate(of(4), today),
    experience: /\d+\s*년/.test(of(5)) ? "1년 이상" : months ? (Number(months[1]) >= 12 ? "1년 이상" : "1년 미만") : /처음|없(습|어|음)/.test(of(5)) ? "처음" : null,
    keepConsent: !part?.[6] ? null : NO.test(part[6]) ? false : YES.test(part[6]) ? true : null,
  };
}

/** AI가 돌려준 값에서 쓸 수 있는 것만 남긴다. */
export function acceptReply(raw: ReplyDraft, shifts: Shift[], today: IsoDate): ReplyDraft {
  const known = (ids: ShiftId[]) => shifts.filter((s) => ids.includes(s.id)).map((s) => s.id);
  const picked = known(raw.shifts);
  return {
    ...raw, shifts: picked, cannotReach: raw.cannotReach && known(raw.cannotReach).filter((id) => picked.includes(id)),
    canStartOn: isDate(raw.canStartOn) ? (raw.canStartOn < today ? today : raw.canStartOn) : null,
  };
}

/** 그 부서에 있는 시간대만 남긴다. 남은 시간대가 없으면 출근 답도 다시 묻는다. */
export function keepShifts(d: ReplyDraft, shifts: Shift[]): ReplyDraft {
  const picked = d.shifts.filter((id) => shifts.some((s) => s.id === id));
  return { ...d, shifts: picked, cannotReach: picked.length || !d.shifts.length ? d.cannotReach && d.cannotReach.filter((id) => picked.includes(id)) : null };
}
