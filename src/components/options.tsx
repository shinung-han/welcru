import { shiftsWithHours } from "@/domain/shift-name";
import type { Department, DeptId, Shift, ShiftId } from "@/domain/types";

/** 걸러 보는 선택 칸은 고르면 몇 명이 나오는지 함께 적는다. */
const withCount = (text: string, n?: number) => (n === undefined ? text : `${text} ${n}명`);

/** 선택 칸 안의 부서 목록. without은 고를 수 없는 부서다. */
export function DeptOptions({ of, without, count }: { of: Department[]; without?: DeptId; count?: (id: DeptId) => number }) {
  return of.filter((d) => d.id !== without).map((d) => <option key={d.id} value={d.id}>{withCount(d.name, count?.(d.id))}</option>);
}

/** 선택 칸 안의 시간대 목록. "D(06시~15시)"처럼 시각을 함께 보여 준다. */
export function ShiftOptions({ of, without, count }: { of: Shift[]; without?: ShiftId; count?: (id: ShiftId) => number }) {
  return of.filter((s) => s.id !== without).map((s) => <option key={s.id} value={s.id}>{withCount(shiftsWithHours(of, [s.id]), count?.(s.id))}</option>);
}
