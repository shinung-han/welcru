import { expect, test } from "vitest";
import { saesol } from "@/data/saesol";
import { changed } from "./changed";
import { findPeople } from "./find-people";

test("이름이나 번호 뒷자리로 직원과 지원자를 함께 찾는다", () => {
  const staff = saesol.staff[0];
  const applicant = saesol.applicants[0];
  expect(findPeople(saesol, staff.phone!.slice(-4)).map((p) => p.href)).toContain(`/staff/${staff.id}`);
  expect(findPeople(saesol, applicant.phone).map((p) => p.href)).toContain(`/people/${applicant.id}`);
  expect(findPeople(saesol, ` ${applicant.name[0]} ${applicant.name.slice(1)}`)[0].name).toBe(applicant.name);
  expect(findPeople(saesol, "")).toEqual([]);
  expect(findPeople(saesol, "01")).toEqual([]);
});

test("직원이 된 지원자는 한 번만, 지운 지원자는 나오지 않는다", () => {
  const a = saesol.applicants[0];
  const hire = { ...saesol.hires[0], applicantId: a.id, staffId: saesol.staff[0].id };
  expect(findPeople({ ...saesol, hires: [hire] }, a.name).some((p) => p.key === a.id)).toBe(false);
  expect(findPeople({ ...saesol, applicants: [{ ...a, erased: { confirmed: false } }] }, a.phone).some((p) => p.key === a.id)).toBe(false);
});

test("빈칸과 없는 값은 고친 것으로 보지 않는다", () => {
  expect(changed({ name: "가", wish: undefined }, { name: "가 ", phone: "" })).toBe(false);
  expect(changed({ name: "가", wish: { shift: "D" } }, { name: "가" })).toBe(true);
  expect(changed([1, "a"], [1, "b"])).toBe(true);
});
