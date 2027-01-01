import { withNeeds } from "@/domain/department";
import { shortPlace } from "@/domain/messages";
import type { SettingsDraft } from "@/domain/settings-draft";
import { finishTime, sortShifts } from "@/domain/shift-time";
import { samePlace } from "@/domain/transfer";
import type { DeptId, Place, Shift, ShiftId, Workplace } from "@/domain/types";

const keyOf = (dept: DeptId | undefined, shift: ShiftId) => `${dept} ${shift}`;

/**
 * 이름이 같은 시간대는 부서가 달라도 같은 id를 쓴다. 그래야 "D"끼리 모아 세고 근무표의 글자도 읽는다.
 * 모든 부서에서 함께 이름을 바꾸면 id는 그대로 두고, 한 부서만 바꾸면 새 시간대로 나눈다.
 */
function idsFor(shifts: Shift[], d: SettingsDraft): Map<string, ShiftId> {
  const slots = d.depts.flatMap((x) => x.slots);
  const names = [...new Set(slots.map((s) => s.name.trim()))];
  const ids = new Map<string, ShiftId>();
  for (const s of shifts) if (names.includes(s.name)) ids.set(s.name, s.id);
  const taken = new Set(ids.values());
  let n = 1;
  for (const name of names) {
    if (ids.has(name)) continue;
    const old = slots.find((s) => s.name.trim() === name && s.sources[0] && !taken.has(s.sources[0].shift))?.sources[0].shift;
    while (taken.has(`shift-${n}`) || shifts.some((s) => s.id === `shift-${n}`)) n += 1;
    const id = old ?? `shift-${n}`;
    taken.add(id);
    ids.set(name, id);
  }
  return ids;
}

function shiftsFrom(d: SettingsDraft, ids: Map<string, ShiftId>, before: Shift[]): Shift[] {
  return sortShifts([...ids].map(([name, id]) => {
    const rows = d.depts.flatMap((x) => x.slots.filter((s) => s.name.trim() === name).map((s) => ({ dept: x.id, s, start: finishTime(s.start), end: finishTime(s.end) })));
    // 가장 많은 부서가 쓰는 시각을 기본으로 두고, 다른 부서만 따로 적는다.
    const votes = (r: { start: string; end: string }) => rows.filter((x) => x.start === r.start && x.end === r.end).length;
    const was = before.find((s) => s.id === id);
    const top = rows.toSorted((a, b) => votes(b) - votes(a) || Number(b.start === was?.start && b.end === was.end) - Number(a.start === was?.start && a.end === was.end))[0];
    const own = rows.filter((r) => r.start !== top.start || r.end !== top.end);
    return withNeeds(
      { id, name, start: top.start, end: top.end, weekdayNeed: 0, weekendNeed: 0, ...(own.length ? { hours: Object.fromEntries(own.map((r) => [r.dept, { start: r.start, end: r.end }])) } : {}) },
      Object.fromEntries(rows.map((r) => [r.dept, { weekday: r.s.weekday, weekend: r.s.weekend }])),
    );
  }));
}

/** 옮겨진 자리를 사람과 기록에 반영한다. 바뀌지 않은 기록은 그대로 둔다. */
function movePeople(w: Workplace, d: SettingsDraft, ids: Map<string, ShiftId>): Workplace {
  const to = new Map<string, Place>();
  const deptTo = new Map<DeptId, DeptId>();
  for (const x of d.depts) {
    for (const s of x.sources) deptTo.set(s, x.id);
    for (const s of x.slots) for (const p of s.sources) to.set(keyOf(p.dept, p.shift), { dept: x.id, shift: ids.get(s.name.trim())! });
  }
  if ([...to].every(([k, p]) => k === keyOf(p.dept, p.shift)) && [...deptTo].every(([a, b]) => a === b) && w.departments.every((x) => deptTo.has(x.id))) return w;

  const first = d.depts[0].id;
  const known = new Set(ids.values());
  const deptOf = (dept: DeptId) => deptTo.get(dept) ?? first;
  /** 부서를 모르는 기록은 그 시간대가 남아 있으면 그대로, 사라졌으면 옮겨 간 곳을 따른다. */
  const loose = (shift: ShiftId) => (known.has(shift) ? shift : [...to].find(([k]) => k.endsWith(` ${shift}`))?.[1].shift ?? [...known][0]);
  const at = (dept: DeptId, shift: ShiftId): Place => to.get(keyOf(dept, shift)) ?? { dept: deptOf(dept), shift: loose(shift) };
  const shiftAt = (dept: DeptId | undefined, shift: ShiftId) => (dept === undefined ? loose(shift) : at(dept, shift).shift);
  const list = (dept: DeptId | undefined, shifts: ShiftId[]) => [...new Set(shifts.filter((s) => known.has(s) || [...to.keys()].some((k) => k.endsWith(` ${s}`))).map((s) => shiftAt(dept, s)))];
  const moveOpt = <T extends { dept?: DeptId; shift: ShiftId }>(x: T): T => ({ ...x, ...(x.dept === undefined ? { shift: loose(x.shift) } : at(x.dept, x.shift)) });
  const old = new Map(w.staff.map((p) => [p.id, p]));

  return {
    ...w,
    staff: w.staff.map((p) => {
      const here = at(p.dept, p.shift);
      const goal = p.wish && at(p.wish.dept ?? p.dept, p.wish.shift);
      const wish = goal && !samePlace(goal, here) ? { ...p.wish!, shift: goal.shift, dept: goal.dept === here.dept ? undefined : goal.dept } : undefined;
      if (wish && !wish.dept) delete wish.dept;
      const next = { ...p, ...here, wish };
      if (!p.wish) delete next.wish;
      return !p.transfers ? next : {
        ...next, transfers: p.transfers.map((t) => (t.done ? t : { ...t, from: at(t.from.dept, t.from.shift), to: at(t.to.dept, t.to.shift) })).filter((t) => t.done || !samePlace(t.from, t.to)),
      };
    }),
    roster: {
      ...w.roster,
      cells: Object.fromEntries(Object.entries(w.roster.cells).map(([id, row]) => [id, row.map((c) => ("shift" in c ? { shift: shiftAt(old.get(id)?.dept, c.shift) } : c))])),
    },
    hires: w.hires.map((h) => ({ ...h, ...at(h.dept, h.shift) })),
    swaps: w.swaps.map((c) => {
      const dept = c.fromDept ?? old.get(c.staffId)?.dept ?? first;
      const [a, b] = [at(dept, c.from), at(c.toDept ?? dept, c.to)];
      const next = { ...c, from: a.shift, to: b.shift, fromDept: a.dept, toDept: b.dept };
      if (a.dept === b.dept) { delete (next as { fromDept?: DeptId }).fromDept; delete (next as { toDept?: DeptId }).toDept; }
      return next;
    }).filter((c) => c.status === "완료" || c.from !== c.to || c.toDept),
    postings: w.postings.map((p) => ({ ...p, seats: p.seats.map(moveOpt) })),
    pastRecords: w.pastRecords.map((p) => ({ ...p, ...(p.dept ? { dept: deptOf(p.dept) } : {}), ...(p.shifts ? { shifts: list(p.dept, p.shifts) } : {}) })),
    applicants: w.applicants.map((a) => ({
      ...a,
      ...(a.dept ? { dept: deptOf(a.dept) } : {}),
      ...(a.answers ? { answers: { ...a.answers, shifts: list(a.dept, a.answers.shifts), cannotReach: list(a.dept, a.answers.cannotReach) } } : {}),
      ...(a.request ? { request: moveOpt({ ...a.request, dept: a.request.dept ?? a.dept }) } : {}),
    })),
  };
}

/** 설정에서 고친 사업장, 부서, 부서별 시간대와 정원을 한 번에 반영한다. */
export function settingsApplied(d: SettingsDraft, w: Workplace): Workplace {
  const name = d.name.trim();
  const ids = idsFor(w.shifts, d);
  return {
    ...movePeople(w, d, ids),
    name, capacity: d.capacity,
    departments: d.depts.map((x) => ({ id: x.id, name: x.name.trim(), ...(x.icon ? { icon: x.icon } : {}) })),
    shifts: shiftsFrom(d, ids, w.shifts),
    // 이미 보낸 문자는 그대로 두고, 보내기 전 문자에만 새 이름을 넣는다.
    messages: name === w.name ? w.messages
      : w.messages.map((m) => (m.sentAt ? m : { ...m, text: m.text.replaceAll(shortPlace(w.name), shortPlace(name)) })),
  };
}
