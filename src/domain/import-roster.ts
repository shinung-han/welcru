import { workingStaff } from "./staff";
import { shiftsOf } from "./department";
import { plannedMove } from "./transfer";
import { daysInMonth, isWeekend } from "./dates";
import type { RosterCell, Shift, ShiftId, Staff, Workplace } from "./types";

export type ReadRoster = {
  staff: Staff[];
  cells: Record<string, RosterCell[]>;
  added: string[];
  /** 재직 중인데 파일에 없는 사람. 퇴사인지는 사람이 정한다. */
  missing: Staff[];
};

const OFF = /^(|-|\/|x|off|o|쉼|휴|휴무|휴가|연차|반차|비번|주휴|대휴)$/i;

export function readCell(raw: unknown, shifts: Shift[]): RosterCell {
  const text = raw == null ? "" : String(raw).trim();
  if (OFF.test(text)) return { off: true };
  const shift = shifts.find((s) => s.name.toLowerCase() === text.toLowerCase());
  return shift ? { shift: shift.id } : { unread: text };
}

/**
 * 한 달 근무표를 읽는다. "이름" 열과 1부터 말일까지의 날짜 열이 있는 표를 받는다.
 * 평일에 가장 많이 나온 시간대를 그 사람의 고정 시간대로 본다.
 */
export function parseRosterRows(rows: unknown[][], w: Workplace): ReadRoster | { error: string } {
  const text = (v: unknown) => (v == null ? "" : String(v).trim());
  const headAt = rows.findIndex((r) => r.some((c) => /^(이름|성명)$/.test(text(c))));
  if (headAt < 0) return { error: "이름 열을 찾지 못했습니다. 첫 줄에 이름과 날짜(1~31)가 있어야 합니다." };
  const head = rows[headAt].map(text);
  const nameAt = head.findIndex((h) => /^(이름|성명)$/.test(h));
  const deptAt = head.findIndex((h) => /^부서$/.test(h));
  const days = daysInMonth(w.roster.month);
  const dayAt = Array.from({ length: days }, (_, d) =>
    head.findIndex((h, i) => i !== nameAt && new RegExp(`^${d + 1}(일|\\s*\\(.\\))?$`).test(h)),
  );
  if (dayAt.includes(-1)) {
    return { error: `${dayAt.indexOf(-1) + 1}일 열을 찾지 못했습니다. 1일부터 ${days}일까지 모두 있어야 합니다.` };
  }

  const body = rows.slice(headAt + 1).filter((r) => text(r[nameAt]));
  const names = body.map((r) => text(r[nameAt]));
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) return { error: `${twice} 님이 두 줄에 있습니다. 한 사람은 한 줄에 적어 주세요.` };

  const working = workingStaff(w);
  const byName = new Map(working.map((p) => [p.name, p]));
  const used = new Set(w.staff.map((p) => p.id));
  const newId = (name: string) => {
    let id = `staff-${name}`;
    for (let n = 2; used.has(id); n += 1) id = `staff-${name}-${n}`;
    return id;
  };
  const staff: Staff[] = [];
  const cells: ReadRoster["cells"] = {};
  const added: string[] = [];
  body.forEach((row, i) => {
    const name = names[i];
    const known = byName.get(name);
    const dept = w.departments.find((d) => d.name === text(row[deptAt]))?.id ?? known?.dept ?? w.departments[0].id;
    // 그 부서가 쓰지 않는 시간대는 잘못 적었을 수 있어 읽지 못한 칸으로 두고 물어본다.
    const month = dayAt.map((c) => readCell(row[c], shiftsOf(w, dept)));
    const shift = mainShift(month, w.roster.month) ?? known?.shift;
    // 한 번도 일하지 않는 새 이름은 근무자로 보지 않는다. (합계, 비고 줄)
    if (!shift) return;
    if (!known) added.push(name);
    const person: Staff = known
      // 옮길 날이 정해진 사람은 그날까지 지금 자리를 지킨다.
      ? plannedMove(known) ? known : { ...known, dept, shift, wish: known.wish?.shift === shift && (known.wish.dept ?? dept) === dept ? undefined : known.wish }
      : { id: newId(name), name, dept, shift, weekend: worksWeekend(month, w.roster.month) };
    staff.push(person);
    cells[person.id] = month;
  });
  if (staff.length === 0) {
    return { error: `근무 시간대(${w.shifts.map((s) => s.name).join(", ")})를 찾지 못했습니다.` };
  }
  const kept = new Set(staff.map((p) => p.id));
  return { staff, cells, added, missing: working.filter((p) => !p.lastDay && !kept.has(p.id)) };
}

const dateOf = (month: string, i: number) => `${month}-${String(i + 1).padStart(2, "0")}`;

function mainShift(cells: RosterCell[], month: string): ShiftId | undefined {
  const count = new Map<ShiftId, number>();
  cells.forEach((c, i) => {
    if ("shift" in c && !isWeekend(dateOf(month, i))) count.set(c.shift, (count.get(c.shift) ?? 0) + 1);
  });
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function worksWeekend(cells: RosterCell[], month: string): Staff["weekend"] {
  const n = cells.filter((c, i) => "shift" in c && isWeekend(dateOf(month, i))).length;
  return n === 0 ? "없음" : n <= 2 ? "격주" : "고정";
}

export function unreadCells(w: Workplace): { staff: Staff; day: number; raw: string }[] {
  return workingStaff(w).flatMap((staff) =>
    (w.roster.cells[staff.id] ?? []).flatMap((c, day) =>
      "unread" in c ? [{ staff, day, raw: c.unread }] : [],
    ),
  );
}
