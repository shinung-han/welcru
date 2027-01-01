import { expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { formatDateShort } from "@/domain/dates";
import { withGa } from "@/domain/josa";
import { tasksOf } from "@/domain/today";
import { roleName } from "./store";

const account = { name: "권이안", phone: "", home: "/board" } as const;

it("직급을 바꾸면 그 이름으로 부르고, 없으면 역할 이름을 쓴다", () => {
  const accounts = { 부소장: { ...account, title: "실장" }, 소장: account };
  expect([roleName({ accounts }, "부소장"), roleName({ accounts }, "소장")]).toEqual(["실장", "소장"]);
});
it("직급의 받침에 맞춰 조사를 붙인다", () => expect([withGa("실장"), withGa("매니저")]).toEqual(["실장이", "매니저가"]));
it("좁은 곳의 날짜에는 연도와 요일이 함께 나온다", () => expect(formatDateShort("2027-01-04")).toBe("2027.1.4 (월)"));
it("오늘 할 일에서 사람 이름에는 부서가 붙고, 여러 명을 묶은 일에는 붙지 않는다", () => {
  const tasks = tasksOf(saesol, "부소장");
  expect(tasks.every((t) => /^\d+명$/.test(t.name) === (t.dept === undefined))).toBe(true);
  expect(tasks.find((t) => t.name === "문하람")?.dept).toMatch(/ 지원$|^부서 미정$/);
});
