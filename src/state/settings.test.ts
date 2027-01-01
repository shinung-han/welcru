import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { candidatesFor, comparePlaces, firstPlace } from "@/domain/compare";
import { offers, shiftsOf, timesOf } from "@/domain/department";
import { writeMessage } from "@/domain/messages";
import { repair } from "@/domain/repair";
import { countSeats, totalGap } from "@/domain/seats";
import { addSlot, draftOf, draftProblem, editSlot, peopleAt, removeDept, removeSlot, type SettingsDraft } from "@/domain/settings-draft";
import type { Workplace } from "@/domain/types";
import { applySettings } from "./actions";

const save = (w: Workplace, ...changes: ((d: SettingsDraft) => SettingsDraft)[]) => applySettings(changes.reduce((d, f) => f(d), draftOf(w)))(w);
const names = (w: Workplace, dept: string) => shiftsOf(w, dept).map((s) => s.name);

describe("부서별 시간대", () => {
  it("B는 이송만 쓰고, 같은 이름이라도 부서마다 시각이 다를 수 있다", () => {
    expect(saesol.departments.map((d) => names(saesol, d.id).includes("B"))).toEqual([true, false, false, false]);
    expect(["dept-1", "dept-3"].map((d) => shiftsOf(saesol, d).find((s) => s.name === "A")!.start)).toEqual(["09:00", "08:00"]);
    expect(countSeats(saesol, {}, "dept-3").map((s) => s.shift.name)).toEqual(["D", "A", "E", "N"]);
  });
  it("아무것도 고치지 않고 저장하면 그대로다", () => {
    const w = save(saesol);
    expect([w.shifts, w.staff, w.applicants, w.hires]).toEqual([saesol.shifts, saesol.staff, saesol.applicants, saesol.hires]);
  });
  it("한 부서에만 A1을 더하고 시각과 정원을 정한다", () => {
    const w = save(saesol, addSlot("dept-2"), editSlot("dept-2", "dept-2 new-1", { name: "A1", start: "0830", end: "1730", weekday: 2 }));
    expect(names(w, "dept-2")).toEqual(["D", "A1", "A", "E", "N"]);
    expect(names(w, "dept-1")).not.toContain("A1");
    expect(totalGap(countSeats(w))).toBe(totalGap(countSeats(saesol)) + 2);
  });
  it("한 부서의 시각만 고치면 다른 부서는 바뀌지 않는다", () => {
    const w = save(saesol, editSlot("dept-1", "dept-1 E", { start: "13:00", end: "22:00" }));
    expect(["dept-1", "dept-2"].map((d) => timesOf(w, d).find((s) => s.id === "E")!.start)).toEqual(["13:00", "14:00"]);
    const a = saesol.applicants.find((x) => x.dept === "dept-1" && !x.outcome)!;
    expect(writeMessage("답 부탁", a, w)).toContain("E(13시~22시)");
    expect(writeMessage("답 부탁", a, w)).toContain("B(10시~19시)");
  });
  it("한 부서의 A를 A1으로 바꾸면 그 부서 사람만 옮겨 간다", () => {
    const w = save(saesol, editSlot("dept-3", "dept-3 A", { name: "A1" }));
    const id = w.shifts.find((s) => s.name === "A1")!.id;
    const at = (x: Workplace, dept: string, shift: string) => x.staff.filter((p) => p.dept === dept && p.shift === shift).length;
    expect([at(w, "dept-3", id), at(w, "dept-3", "A"), at(w, "dept-1", "A")]).toEqual([at(saesol, "dept-3", "A"), 0, at(saesol, "dept-1", "A")]);
    expect(offers(w.shifts.find((s) => s.id === "A")!, "dept-3")).toBe(false);
    expect(totalGap(countSeats(w))).toBe(6);
  });
  it("모든 부서에서 이름을 바꾸면 기록은 그대로 이어진다", () => {
    const w = save(saesol, ...saesol.departments.map((d) => editSlot(d.id, `${d.id} N`, { name: "밤" })));
    expect(w.shifts.find((s) => s.id === "N")!.name).toBe("밤");
    expect(w.staff).toEqual(saesol.staff);
  });
  it("시간대를 지우면 고른 시간대로 사람, 근무표, 정원이 합쳐진다", () => {
    const b = draftOf(saesol).depts[0].slots.find((s) => s.name === "B")!;
    expect(peopleAt(saesol, b.sources).staff).toBe(4);
    const w = save(saesol, removeSlot("dept-1", "dept-1 B", "dept-1 A"));
    expect(w.shifts.map((s) => s.name)).toEqual(["D", "A", "E", "N"]);
    expect(JSON.stringify([w.staff, w.roster.cells, w.hires])).not.toContain('"B"');
    expect([totalGap(countSeats(w)), w.shifts[1].weekdayNeed]).toEqual([6, 20]);
  });
  it("부서를 합치면 없던 시간대도 그 부서의 시각으로 따라간다", () => {
    const w = save(saesol, removeDept("dept-1", "dept-3"));
    expect(names(w, "dept-3")).toEqual(["D", "A", "B", "E", "N"]);
    expect(shiftsOf(w, "dept-3").find((s) => s.name === "A")!.start).toBe("08:00");
    expect(w.staff.every((p) => p.dept !== "dept-1")).toBe(true);
  });
  it("빈 이름과 겹친 이름, 잘못된 시각은 저장하지 못한다", () => {
    const bad = (patch: object) => draftProblem(editSlot("dept-1", "dept-1 A", patch)(draftOf(saesol)))?.text;
    expect([bad({ name: " " }), bad({ name: "d" }), bad({ start: "99" }), bad({})].map(Boolean)).toEqual([true, true, true, false]);
  });
  it("쓰지 않는 시간대에 사람이 있으면 배치판에서 빠지지 않게 더한다", () => {
    const p = saesol.staff.find((x) => x.dept === "dept-3" && !x.lastDay)!;
    const w = repair({ ...saesol, staff: saesol.staff.map((x) => (x === p ? { ...x, shift: "B" } : x)) });
    expect(countSeats(w, {}, "dept-3").find((s) => s.shift.id === "B")).toMatchObject({ need: 0, filled: 1, over: 1 });
  });
});

describe("같은 자리를 두고 비교하기", () => {
  it("그 부서와 시간대에서 일할 수 있는 면접자만 나온다", () => {
    for (const p of comparePlaces(saesol)) {
      const list = candidatesFor(saesol, p);
      expect(list).toHaveLength(p.count);
      for (const a of list) expect([Boolean(a.review), a.answers!.shifts.includes(p.shift), !a.dept || a.dept === p.dept]).toEqual([true, true, true]);
    }
    expect(firstPlace(saesol, { shift: "D" })?.shift).toBe("D");
  });
});
