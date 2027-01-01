import { expect, it } from "vitest";
import { isDate } from "@/domain/dates";
import { EMPTY_REPLY } from "@/domain/read-reply";
import { FINAL, PRACTICE } from "./cases";
import friends from "./friends.json";
import { answerOf, gradeCase, summarize, TODAY } from "./grade";
import { reportText } from "./report";

const ALL = [...PRACTICE, ...FINAL];

it("정답이 실제로 있는 시간대와 날짜이고 겹치는 답장이 없다", () => {
  expect([PRACTICE.length, FINAL.length]).toEqual([30, 20]);
  expect(new Set([...ALL, ...friends as typeof ALL].map((c) => c.id)).size).toBe(50 + friends.length);
  expect(new Set(ALL.map((c) => c.text)).size).toBe(50);
  for (const c of [...ALL, ...friends as typeof ALL]) {
    const d = answerOf(c);
    if (d.canStartOn) expect(isDate(d.canStartOn) && d.canStartOn >= TODAY, c.id).toBe(true);
    expect((d.cannotReach ?? []).every((s) => d.shifts.includes(s)), c.id).toBe(true);
    expect(gradeCase(c, d).every((m) => m.mark === "맞음"), c.id).toBe(true);
  }
});

it("틀린 값을 채운 것과 비워 둔 것을 나눠 세고 답하지 못한 것은 비율에서 뺀다", () => {
  const c = PRACTICE[16]; // 주말, 시작, 경험이 확인 필요
  const s = summarize("x", [{ c, marks: gradeCase(c, { ...answerOf(c), weekend: "매주", keepConsent: null }) }, { c, marks: gradeCase(c, EMPTY_REPLY) }, { c, marks: null }]);
  expect(s).toMatchObject({ count: 3, failed: 1, exact: 0, unsure: 6, keptUnsure: 5 });
  expect(s.fields.주말).toEqual({ 맞음: 1, "잘못 채움": 1, "비워 둠": 0 });
  expect(s.fields.보관).toEqual({ 맞음: 0, "잘못 채움": 0, "비워 둠": 2 });
});

it("결과에 마지막 채점용 답장의 글이 나오지 않는다", () => {
  const graded = FINAL.map((c) => ({ c, marks: gradeCase(c, EMPTY_REPLY) }));
  const text = reportText({ at: "", reader: "", prompt: "", whole: true, groups: [summarize("연습", []), summarize("마지막", graded)], cost: 0, calls: 0, seconds: null }, [], []);
  expect(FINAL.some((c) => text.includes(c.id) || text.includes(c.text))).toBe(false);
});
