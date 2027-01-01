import { shiftsWithHours } from "@/domain/shift-name";
import type { Department, DeptId, Shift, ShiftId } from "@/domain/types";

/** 선택 칸 안의 부서 목록. without은 고를 수 없는 부서다. */
export function DeptOptions({ of, without }: { of: Department[]; without?: DeptId }) {
  return of.filter((d) => d.id !== without).map((d) => <option key={d.id} value={d.id}>{d.name}</option>);
}

/** 선택 칸 안의 시간대 목록. "D 06:00-15:00"처럼 시각을 함께 보여 준다. */
export function ShiftOptions({ of, without }: { of: Shift[]; without?: ShiftId }) {
  return of.filter((s) => s.id !== without).map((s) => <option key={s.id} value={s.id}>{shiftsWithHours(of, [s.id])}</option>);
}
