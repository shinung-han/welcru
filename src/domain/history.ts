import { repair } from "./repair";
import { sortShifts } from "./shift-time";
import type { LogEntry, Patch, Workplace } from "./types";

const LISTS = ["shifts", "staff", "hires", "postings", "applicants", "pastRecords", "swaps", "messages", "reports", "worklogs", "aiReads"] as const;
/** 목록이 아니라 값 하나인 설정 */
const VALUES = ["name", "capacity", "departments", "payday", "templates"] as const;
const isValue = (list: string): list is (typeof VALUES)[number] => (VALUES as readonly string[]).includes(list);
type List = (typeof LISTS)[number];
type Item = { id: string };

/** 되돌리는 데 필요한 전후 값은 최근 기록에만 남긴다. */
const KEEP_PATCHES = 40;
const KEEP_ENTRIES = 200;

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** 두 상태에서 달라진 기록만 뽑는다. */
export function diff(before: Workplace, after: Workplace): Patch[] {
  const patches: Patch[] = [];
  for (const list of LISTS) {
    if (before[list] === after[list]) continue;
    const old = new Map((before[list] as Item[]).map((x, i) => [x.id, { x, i }]));
    (after[list] as Item[]).forEach((x, i) => {
      const was = old.get(x.id);
      old.delete(x.id);
      if (!was) patches.push({ list, id: x.id, index: i, before: null, after: x });
      else if (!same(was.x, x)) patches.push({ list, id: x.id, index: was.i, before: was.x, after: x });
    });
    for (const [id, { x, i }] of old) patches.push({ list, id, index: i, before: x, after: null });
  }
  for (const id of new Set([...Object.keys(before.roster.cells), ...Object.keys(after.roster.cells)])) {
    const [a, b] = [before.roster.cells[id] ?? null, after.roster.cells[id] ?? null];
    if (!same(a, b)) patches.push({ list: "roster", id, index: 0, before: a, after: b });
  }
  if (!same(before.interviewTimes, after.interviewTimes)) {
    patches.push({ list: "interviewTimes", id: "", index: 0, before: before.interviewTimes, after: after.interviewTimes });
  }
  for (const k of VALUES) if (!same(before[k], after[k])) patches.push({ list: k, id: "", index: 0, before: before[k] ?? null, after: after[k] ?? null });
  return patches;
}

const current = (w: Workplace, p: Patch): unknown => {
  if (p.list === "roster") return w.roster.cells[p.id] ?? null;
  if (p.list === "interviewTimes") return w.interviewTimes;
  if (isValue(p.list)) return w[p.list] ?? null;
  return (w[p.list as List] as Item[]).find((x) => x.id === p.id) ?? null;
};
const flip = (p: Patch): Patch => ({ ...p, before: p.after, after: p.before });

function put(w: Workplace, p: Patch): Workplace {
  if (isValue(p.list)) return { ...w, [p.list]: p.after ?? undefined };
  if (p.list === "interviewTimes") return { ...w, interviewTimes: p.after as Workplace["interviewTimes"] };
  if (p.list === "roster") {
    const cells = { ...w.roster.cells };
    if (p.after) cells[p.id] = p.after as Workplace["roster"]["cells"][string];
    else delete cells[p.id];
    return { ...w, roster: { ...w.roster, cells } };
  }
  const items = w[p.list as List] as Item[];
  const without = items.filter((x) => x.id !== p.id);
  const at = items.findIndex((x) => x.id === p.id);
  if (p.after) without.splice(at < 0 ? p.index : at, 0, p.after as Item);
  return p.list === "shifts" ? { ...w, shifts: sortShifts(without as Workplace["shifts"]) } : { ...w, [p.list]: without };
}

/** 그 뒤에 같은 기록이 또 바뀌었으면 되돌리지 않는다. */
export const canToggle = (w: Workplace, e: LogEntry) =>
  e.patches.length > 0 && e.patches.every((p) => same(current(w, p), p.after));

/** 되돌리기. 이미 되돌린 기록이면 다시 적용한다. */
export function toggleEntry(w: Workplace, id: string): Workplace {
  const entry = w.log.find((e) => e.id === id);
  if (!entry || !canToggle(w, entry)) return w;
  // 여러 명을 되살릴 때 앞자리부터 넣어야 원래 순서가 된다.
  const flipped = entry.patches.map(flip).sort((a, b) => a.index - b.index);
  return {
    ...repair(flipped.reduce(put, w)),
    log: w.log.map((e) => (e.id === id ? { ...e, patches: flipped, undone: !e.undone } : e)),
  };
}

export function record(before: Workplace, after: Workplace, entry: Omit<LogEntry, "id" | "patches">, final: boolean): Workplace {
  const last = Number(after.log[0]?.id.split("-")[1] ?? 0);
  const patches = final ? [] : diff(before, after);
  return {
    ...after,
    log: [{ ...entry, id: `log-${last + 1}`, patches }, ...after.log]
      .slice(0, KEEP_ENTRIES)
      .map((e, i) => (i >= KEEP_PATCHES && e.patches.length ? { ...e, patches: [] } : e)),
  };
}
