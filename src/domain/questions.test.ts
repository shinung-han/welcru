import { expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { matchApplicant } from "./matching";
import { buildQuestions, toAnswers, toDraft, toggleAnswer, type Draft } from "./questions";

const pick = (draft: Draft, key: keyof Draft, value: string) =>
  toggleAnswer(draft, buildQuestions(saesol, draft).find((q) => q.key === key)!, value);
const fill = (steps: [keyof Draft, string][]) =>
  steps.reduce((d, [k, v]) => pick(d, k, v), toDraft(null, saesol));
const statusOf = (draft: Draft) =>
  matchApplicant({ ...saesol.applicants[0], answers: toAnswers(draft, saesol) }, saesol);

it("답을 바꾸면 맞는 자리가 바뀐다", () => {
  const base = fill([["shifts", "D"], ["weekend", "격주"], ["reach", "all"], ["start", "month"], ["experience", "처음"]]);
  expect(statusOf(base)).toEqual({ status: "바로 배치 가능", shifts: ["D"] });
  expect(statusOf(pick(base, "reach", "D"))).toEqual({ status: "맞는 자리 없음", reason: "출근" });
  expect(statusOf(pick(base, "start", "later"))).toEqual({ status: "맞는 자리 없음", reason: "시작일" });
});

it("모두 올 수 있다와 어렵다는 함께 고를 수 없고, 시간대를 바꾸면 다시 묻는다", () => {
  const d = fill([["shifts", "D"], ["shifts", "A"], ["reach", "all"], ["reach", "D"]]);
  expect(d.reach).toEqual(["D"]);
  expect(pick(d, "reach", "all").reach).toEqual(["all"]);
  expect(pick(d, "shifts", "D")).toMatchObject({ shifts: ["A"], reach: [] });
});

it("저장한 답을 다시 열어도 같은 답이 된다", () => {
  for (const a of saesol.applicants) {
    if (!a.answers || !a.answers.weekend || !a.answers.canStartOn) continue;
    const again = toAnswers(toDraft(a.answers, saesol), saesol);
    expect({ ...again, canStartOn: null }).toEqual({ ...a.answers, canStartOn: null });
    expect(again.canStartOn! > saesol.startBy).toBe(a.answers.canStartOn > saesol.startBy);
  }
});
