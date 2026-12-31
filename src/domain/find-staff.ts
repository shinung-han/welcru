import { addDays, mondayOf } from "./dates";
import type { IsoDate, Staff, Workplace } from "./types";

/** 이름에 적은 글자가 들어간 근무자. 이름 순서로 나온다. */
export function findStaff(staff: Staff[], text: string): Staff[] {
  const word = text.replace(/\s/g, "");
  return staff.filter((p) => p.name.includes(word)).sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

export type DayWork = { date: IsoDate; kind: "근무" | "쉼" | "확인 필요" | "기록 없음"; shift?: string };

/** 오늘이 든 주의 월요일부터 일요일까지, 근무표에 적힌 그 사람의 근무 */
export function weekOf(w: Workplace, person: Staff): DayWork[] {
  return Array.from({ length: 7 }, (_, i): DayWork => {
    const date = addDays(mondayOf(w.today), i);
    const cell = date.startsWith(w.roster.month) ? w.roster.cells[person.id]?.[Number(date.slice(8)) - 1] : undefined;
    if (!cell || (person.lastDay && date > person.lastDay)) return { date, kind: "기록 없음" };
    if ("shift" in cell) return { date, kind: "근무", shift: cell.shift };
    return { date, kind: "off" in cell ? "쉼" : "확인 필요" };
  });
}
