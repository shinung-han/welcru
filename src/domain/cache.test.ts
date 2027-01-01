import { expect, test } from "vitest";
import { saesol } from "@/data/saesol";
import { answerQuestions } from "@/state/actions";
import { matchApplicant } from "./matching";
import { once } from "./cache";
import { tasksOf } from "./today";

test("같은 기록은 한 번만 계산하고, 기록이 바뀌면 다시 계산한다", () => {
  let n = 0;
  const count = once((w) => { n += 1; return w.applicants.length; });
  count(saesol);
  count(saesol);
  expect(n).toBe(1);
  expect(count({ ...saesol, applicants: [] })).toBe(0);
  expect(n).toBe(2);
});

test("답을 적으면 지원자 상태와 할 일이 바로 바뀐다", () => {
  const a = saesol.applicants.find((x) => !x.answers && !x.outcome)!;
  expect(matchApplicant(a, saesol).status).toBe("답을 기다리는 중");
  const before = tasksOf(saesol, "부소장");
  expect(tasksOf(saesol, "부소장")).toBe(before);
  const next = answerQuestions(a.id, { shifts: [saesol.shifts[0].id], cannotReach: [], weekend: null, canStartOn: null } as never)(saesol);
  expect(matchApplicant(next.applicants.find((x) => x.id === a.id)!, next).status).not.toBe("답을 기다리는 중");
  expect(tasksOf(next, "부소장").some((t) => t.id === `call-${a.id}`)).toBe(true);
});
