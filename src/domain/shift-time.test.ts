import { expect, test } from "vitest";
import { saesol } from "@/data/saesol";
import { capacityOf } from "./seats";
import { record, toggleEntry } from "./history";
import { finishTime, sortShifts, typeTime } from "./shift-time";
import { buildTimeline } from "./timeline";
import { applySettings } from "@/state/actions";
import { addSlot, draftOf, editSlot } from "./settings-draft";

test("숫자만 적어도 시각이 된다", () => {
  expect(["0", "09", "093", "0930", "09:301"].map(typeTime)).toEqual(["0", "09", "093", "09:30", "09:30"]);
  expect(["9", "13", "930", "1830", "09:30"].map(finishTime)).toEqual(["09:00", "13:00", "09:30", "18:30", "09:30"]);
  expect(["", "99", "2560"].map(finishTime)).toEqual(["", "99", "2560"]);
});

const b = { id: "shift-1", name: "B2", start: "09:30", end: "18:30", weekdayNeed: 0, weekendNeed: 0 };
test("시간대는 시작이 이른 순서로 놓인다", () => {
  expect(sortShifts([...saesol.shifts, b]).map((s) => s.name)).toEqual(["D", "A", "B2", "B", "E", "N"]);
  expect(sortShifts([{ ...b, start: "" }, ...saesol.shifts]).at(-1)!.name).toBe("B2");
  expect(buildTimeline([b]).ticks[0].label).toBe("09시 30분");
});

test("바꾼 이름은 변경 기록에서 되돌릴 수 있다", () => {
  const after = applySettings({ ...editSlot("dept-1", "dept-1 new-1", { name: "B2", start: "0930", end: "18:30" })(addSlot("dept-1")(draftOf(saesol))), name: "한빛 빌딩", capacity: 110 })(saesol);
  const w = record(saesol, after, { at: "2027-01-14 09:00", who: "권이안 부소장", kind: "배치", text: "" }, false);
  const back = toggleEntry(w, w.log[0].id);
  expect(after.capacity).toBe(110);
  expect(capacityOf(after)).toEqual({ total: 110, split: 100, rest: 10 });
  expect(back.name).toBe(saesol.name);
  expect(back.capacity).toBeUndefined();
  expect(back.shifts).toEqual(saesol.shifts);
});

test("사업장 이름을 바꾸면 아직 보내지 않은 문자에도 들어간다", () => {
  const next = applySettings({ ...draftOf(saesol), name: "한빛 빌딩" })(saesol);
  expect(next.name).toBe("한빛 빌딩");
  expect(next.messages.some((m) => !m.sentAt && m.text.includes("새솔누리"))).toBe(false);
  expect(next.messages.filter((m) => m.sentAt)).toEqual(saesol.messages.filter((m) => m.sentAt));
});
