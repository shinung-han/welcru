import { formatHours } from "./dates";
import type { Shift, ShiftId } from "./types";

export const shiftName = (shifts: Shift[], id: ShiftId) =>
  shifts.find((s) => s.id === id)?.name ?? "지운 시간대";
export const shiftNames = (shifts: Shift[], ids: ShiftId[]) =>
  ids.map((id) => shiftName(shifts, id)).join(", ");
/** "06시~15시". 부서를 모르는데 부서마다 시각이 다르면 "09시~18시 또는 08시~17시"로 모두 적는다. */
export const hoursText = (s: Shift) => [...new Set([
  ...(!s.hours || !s.needs || Object.keys(s.needs).some((d) => !s.hours![d]) ? [formatHours(s)] : []), ...Object.values(s.hours ?? {}).map(formatHours),
])].join(" 또는 ");
/** 처음 보는 사람도 알 수 있게 시간을 붙인 이름. 예: "E(14시~23시)" */
export const shiftsWithHours = (shifts: Shift[], ids: ShiftId[]) =>
  ids.map((id) => {
    const s = shifts.find((x) => x.id === id);
    return s ? `${s.name}(${hoursText(s)})` : "지운 시간대";
  }).join(", ");
