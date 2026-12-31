import type { Shift, ShiftId } from "./types";

export const shiftName = (shifts: Shift[], id: ShiftId) =>
  shifts.find((s) => s.id === id)?.name ?? "지운 시간대";
export const shiftNames = (shifts: Shift[], ids: ShiftId[]) =>
  ids.map((id) => shiftName(shifts, id)).join(", ");
