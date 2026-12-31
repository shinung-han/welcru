import { expect, test } from "vitest";
import { saesol } from "@/data/saesol";
import { addDays, isDate } from "./dates";
import { dueHires } from "./onboarding";
import { repairDates } from "./repair";
import { tasksOf } from "./today";

test("연도를 적는 도중의 날짜를 거른다", () => {
  expect(["2027-01-25", "2028-02-29"].every(isDate)).toBe(true);
  expect(["", "20270-01-25", "0002-01-25", "2027-02-30", "2027-13-01", null].some(isDate)).toBe(false);
  expect(addDays("20270-01-25", 3)).toBe("20270-01-25");
});

test("잘못된 시작일이 저장돼 있어도 할 일을 셀 수 있고, 그 날짜만 비워진다", () => {
  const bad = { ...saesol, hires: saesol.hires.map((h, i) => (i ? h : { ...h, startsOn: "20270-01-25" })) };
  expect(() => dueHires(bad)).not.toThrow();
  const fixed = repairDates(bad);
  expect(fixed.hires[0].startsOn).toBeNull();
  expect(fixed.hires.slice(1)).toEqual(saesol.hires.slice(1));
  expect(() => tasksOf(fixed, "부소장")).not.toThrow();
  expect(repairDates(saesol).staff).toEqual(saesol.staff);
});
