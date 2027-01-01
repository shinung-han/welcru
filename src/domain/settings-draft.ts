import { needOf, shiftsOf } from "./department";
import { capacityOf } from "./seats";
import { finishTime, isTime, sortShifts } from "./shift-time";
import { isWorking } from "./staff";
import { plannedMove } from "./transfer";
import type { DeptId, Place, ShiftId, Workplace } from "./types";

/** 설정 화면에서 고치는 한 부서의 시간대. sources는 저장하면 이 칸으로 옮겨 올 지금의 자리다. */
export type DraftSlot = { key: string; name: string; start: string; end: string; weekday: number; weekend: number; sources: Place[] };
/** sources는 이 부서로 합칠 지금의 부서다. */
export type DraftDept = { id: DeptId; name: string; icon?: string; sources: DeptId[]; slots: DraftSlot[] };
export type SettingsDraft = { name: string; capacity: number; depts: DraftDept[] };

export const draftOf = (w: Workplace): SettingsDraft => ({
  name: w.name, capacity: capacityOf(w).total,
  depts: w.departments.map((d) => ({
    id: d.id, name: d.name, ...(d.icon ? { icon: d.icon } : {}), sources: [d.id],
    slots: shiftsOf(w, d.id).map((s) => ({ key: `${d.id} ${s.id}`, name: s.name, start: s.start, end: s.end, ...needOf(s, d.id), sources: [{ dept: d.id, shift: s.id }] })),
  })),
});

const nextNumber = (ids: string[], head: string) => Math.max(0, ...ids.filter((x) => x.startsWith(head)).map((x) => Number(x.slice(head.length)) || 0)) + 1;
const editDept = (d: SettingsDraft, id: DeptId, fn: (x: DraftDept) => DraftDept): SettingsDraft => ({ ...d, depts: d.depts.map((x) => (x.id === id ? fn(x) : x)) });
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const renameDept = (id: DeptId, name: string) => (d: SettingsDraft) => editDept(d, id, (x) => ({ ...x, name }));
export const setDeptIcon = (id: DeptId, icon: string) => (d: SettingsDraft) => editDept(d, id, (x) => ({ ...x, icon }));
/** 새 부서는 첫 부서와 같은 시간대를 정원 0명으로 가지고 시작한다. */
export const addDept = (name: string) => (d: SettingsDraft, w: Workplace): SettingsDraft => {
  const id = `dept-${nextNumber([...w.departments, ...d.depts].map((x) => x.id), "dept-")}`;
  return { ...d, depts: [...d.depts, { id, name, sources: [], slots: d.depts[0].slots.map((s) => ({ ...s, key: `${id} ${s.key}`, weekday: 0, weekend: 0, sources: [] })) }] };
};
export const moveDept = (id: DeptId, by: -1 | 1) => (d: SettingsDraft): SettingsDraft => {
  const depts = [...d.depts];
  const from = depts.findIndex((x) => x.id === id);
  if (from < 0 || !depts[from + by]) return d;
  [depts[from], depts[from + by]] = [depts[from + by], depts[from]];
  return { ...d, depts };
};
const join = (a: DraftSlot, b: DraftSlot): DraftSlot => ({ ...a, weekday: a.weekday + b.weekday, weekend: a.weekend + b.weekend, sources: [...a.sources, ...b.sources] });
/** 부서를 지우고 사람과 정원을 to로 합친다. 이름이 같은 시간대끼리 합치고, 없는 시간대는 그대로 옮긴다. */
export const removeDept = (id: DeptId, to: DeptId) => (d: SettingsDraft): SettingsDraft => {
  const gone = d.depts.find((x) => x.id === id);
  if (!gone || id === to || !d.depts.some((x) => x.id === to)) return d;
  const next = editDept(d, to, (x) => ({
    ...x, sources: [...x.sources, ...gone.sources],
    slots: gone.slots.reduce((slots, g) => {
      if (slots.some((s) => same(s.name, g.name))) return slots.map((s) => (same(s.name, g.name) ? join(s, g) : s));
      return g.weekday || g.weekend || g.sources.length ? [...slots, g] : slots;
    }, x.slots),
  }));
  return { ...next, depts: next.depts.filter((x) => x.id !== id) };
};

export const editSlot = (dept: DeptId, key: string, patch: Partial<DraftSlot>) => (d: SettingsDraft) =>
  editDept(d, dept, (x) => ({ ...x, slots: x.slots.map((s) => (s.key === key ? { ...s, ...patch } : s)) }));
export const addSlot = (dept: DeptId) => (d: SettingsDraft) => editDept(d, dept, (x) => ({
  ...x, slots: [...x.slots, { key: `${dept} new-${nextNumber(x.slots.map((s) => s.key), `${dept} new-`)}`, name: "", start: "", end: "", weekday: 0, weekend: 0, sources: [] }],
}));
/** 시간대를 지운다. to를 주면 그곳의 사람과 정원을 합친다. */
export const removeSlot = (dept: DeptId, key: string, to?: string) => (d: SettingsDraft) => editDept(d, dept, (x) => {
  const gone = x.slots.find((s) => s.key === key);
  return { ...x, slots: x.slots.filter((s) => s.key !== key).map((s) => (gone && s.key === to ? join(s, gone) : s)) };
});
export const sortSlots = (dept: DeptId) => (d: SettingsDraft) => editDept(d, dept, (x) => ({ ...x, slots: sortShifts(x.slots) }));

const placeKey = (p: Place) => `${p.dept} ${p.shift}`;
/** 지금 그 자리에 딸린 사람. 하나라도 있으면 지우기 전에 옮길 곳을 골라야 한다. last는 그 이름의 시간대가 다른 부서에 없는지다. */
export function peopleAt(w: Workplace, sources: Place[], last = false) {
  const at = new Set(sources.map(placeKey));
  const has = (dept: DeptId | undefined, shift: ShiftId) => at.has(`${dept} ${shift}`);
  const staff = w.staff.filter((p) => isWorking(p, w.today) && has(p.dept, p.shift)).length;
  const others = w.hires.filter((h) => !h.staffId && !h.left && has(h.dept, h.shift)).length
    + w.staff.filter((p) => isWorking(p, w.today) && !has(p.dept, p.shift) && ((p.wish && has(p.wish.dept ?? p.dept, p.wish.shift)) || (plannedMove(p) && has(plannedMove(p)!.to.dept, plannedMove(p)!.to.shift)))).length
    + w.applicants.filter((a) => !a.outcome && (a.answers?.shifts.some((s) => has(a.dept, s) || (last && !a.dept && sources.some((p) => p.shift === s))) || (a.request && has(a.request.dept ?? a.dept, a.request.shift)))).length;
  return { staff, others, any: staff + others > 0 };
}
/** 지금 그 부서에 딸린 사람. 시간대를 아직 모르는 지원자도 센다. */
export function peopleIn(w: Workplace, depts: DeptId[]) {
  const staff = w.staff.filter((p) => isWorking(p, w.today) && depts.includes(p.dept)).length;
  const others = w.hires.filter((h) => !h.staffId && !h.left && depts.includes(h.dept)).length + w.applicants.filter((a) => !a.erased && a.dept && depts.includes(a.dept)).length
    + w.staff.filter((p) => !depts.includes(p.dept) && ((p.wish?.dept && depts.includes(p.wish.dept)) || depts.includes(plannedMove(p)?.to.dept ?? ""))).length;
  return { staff, others, any: staff + others > 0 };
}

/** 저장하면 안 되는 이유와 고칠 부서. 없으면 null */
export function draftProblem(d: SettingsDraft): { text: string; dept?: DeptId } | null {
  if (!d.name.trim()) return { text: "사업장 이름을 적어 주세요." };
  const twice = (names: string[]) => names.find((n, i) => names.findIndex((x) => same(x, n)) !== i);
  if (d.depts.some((x) => !x.name.trim())) return { text: "이름이 비어 있는 부서가 있습니다." };
  const dept = twice(d.depts.map((x) => x.name));
  if (dept) return { text: `${dept.trim()} 부서가 두 번 있습니다.` };
  for (const x of d.depts) {
    const at = { dept: x.id };
    if (!x.slots.length) return { ...at, text: `${x.name}에 시간대를 하나 이상 넣어 주세요.` };
    if (x.slots.some((s) => !s.name.trim())) return { ...at, text: `${x.name}에 이름이 비어 있는 시간대가 있습니다.` };
    const name = twice(x.slots.map((s) => s.name));
    if (name) return { ...at, text: `${x.name}에 ${name.trim()} 시간대가 두 번 있습니다.` };
    const bad = x.slots.find((s) => !isTime(finishTime(s.start)) || !isTime(finishTime(s.end)));
    if (bad) return { ...at, text: `${x.name} ${bad.name}의 시각을 0600처럼 숫자로 적어 주세요.` };
  }
  return null;
}
