import { expect, test } from "vitest";
import { saesol } from "@/data/saesol";
import { findStaff, weekOf } from "./find-staff";

test("이름 일부로 근무자를 찾고 이번 주 근무를 본다", () => {
  expect(findStaff(saesol.staff, " 한 이든 ").map((p) => p.name)).toEqual(["한이든"]);
  expect(findStaff(saesol.staff, "")).toHaveLength(saesol.staff.length);
  const p = findStaff(saesol.staff, "한이든")[0];
  const week = weekOf(saesol, p);
  expect(week.map((d) => d.date)).toEqual(["11", "12", "13", "14", "15", "16", "17"].map((d) => `2027-01-${d}`));
  expect(week[3]).toEqual({ date: "2027-01-14", kind: "근무", shift: "E" });
  expect(weekOf({ ...saesol, today: "2027-02-08" }, p).every((d) => d.kind === "기록 없음")).toBe(true);
});
