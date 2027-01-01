import { expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { upgrade } from "@/data/upgrade";
import { addAiRead, dropFix, eraseApplicant, eraseDue, removeApplicants } from "@/state/actions";
import { fixesOf, fixGroups, hidePersonal } from "./ai-record";
import { toggleEntry, record } from "./history";
import { EMPTY_REPLY, type ReplyDraft } from "./read-reply";
import type { Workplace } from "./types";

const ai: ReplyDraft = { shifts: ["D", "A"], cannotReach: ["D"], weekend: "매주", canStartOn: "2027-01-25", experience: null, keepConsent: true };
const TEXT = "1. D, A\n2. 한별이 때문에 격주요 010-1234-5678\n3. D는 어려워요\n4. 1/25\n5. 처음\n6. 네";
const fixes = (person: Partial<ReplyDraft>, text = TEXT) => fixesOf(ai, { ...ai, ...person }, text, saesol.shifts, "김한별");

it("AI가 채운 값과 다르게 저장한 항목만 답장의 말과 함께 남긴다", () => {
  expect(fixes({})).toEqual([]);
  expect(fixes({ weekend: "격주", experience: "처음" })).toEqual([
    { field: "주말 근무", ai: "매주", person: "격주", said: "○○이 때문에 격주요 (번호)" },
    { field: "일한 기간", ai: "비워 둠", person: "처음", said: "처음" },
  ]);
  expect(fixes({ weekend: "격주" }, "주말은 한 주 걸러 돼요. 나이는 비밀이에요")[0].said).toBe("주말은 한 주 걸러 돼요");
});

it("시간대를 빼서 함께 사라진 출근 답은 고친 것으로 세지 않는다", () => {
  expect(fixes({ shifts: ["A"], cannotReach: [] }).map((x) => x.field)).toEqual(["일할 수 있는 시간"]);
});

it("이름과 번호를 가리되 날짜와 시각은 남긴다", () => {
  expect(hidePersonal("김한별입니다 01012345678 a.b@c.kr", "김한별")).toBe("○○입니다 (번호) (메일)");
  expect(hidePersonal("2027-02-01 8시", "김한별")).not.toContain("김");
  expect(hidePersonal("2.1 부터 08-17", "김한별")).toBe("2.1 부터 08-17");
});

it("틀리게 채운 것과 비워 둔 것을 나누고 많은 항목부터 보여 준다", () => {
  const w = addAiRead("x", fixes({ weekend: "격주", keepConsent: false }))(addAiRead("y", fixes({ weekend: "평일만", experience: "처음" }))(saesol));
  expect(fixGroups(w.aiReads, false).map((g) => [g.field, g.list.length])).toEqual([["주말 근무", 2], ["연락처 보관", 1]]);
  expect(fixGroups(w.aiReads, true).map((g) => g.field)).toEqual(["일한 기간"]);
  expect(fixGroups(dropFix(w.aiReads[0].id, "주말 근무")(w).aiReads, false)[0].list).toHaveLength(1);
});

it("지원자 정보를 지우면 답장의 말과 누구였는지가 변경 기록에서도 사라진다", () => {
  const a = saesol.applicants.find((x) => !x.outcome && !x.erased && !saesol.hires.some((h) => h.applicantId === x.id))!;
  const settled: Workplace = { ...saesol, applicants: saesol.applicants.map((x) => (x.id === a.id ? { ...x, outcome: { result: "불합격", reason: "", by: "부소장", on: saesol.today } as never } : x)) };
  const read = addAiRead(a.id, fixes({ weekend: "격주" }))(settled);
  const dropped = record(read, dropFix(read.aiReads[0].id, "연락처 보관")(read), { at: "2027-01-14 10:00", who: "", kind: "지원자", text: "" }, false);
  for (const after of [eraseApplicant(a.id)(dropped), removeApplicants([a.id])(dropped)]) {
    expect(after.aiReads[0]).toEqual({ id: read.aiReads[0].id, on: saesol.today, fixes: [{ field: "주말 근무", ai: "매주", person: "격주" }] });
  }
  const logged = record(settled, read, { at: "2027-01-14 10:00", who: "", kind: "지원자", text: "" }, false);
  expect(JSON.stringify(eraseApplicant(a.id)(logged))).not.toContain("때문에 격주요");
  expect(toggleEntry(logged, logged.log[0].id).aiReads).toEqual([]);
});

it("답장의 말은 6개월이 지나면 지운다", () => {
  const w = addAiRead("x", fixes({ weekend: "격주" }))(saesol);
  expect(eraseDue({ ...w, today: "2027-07-13" }).aiReads[0].fixes[0].said).toBeDefined();
  expect(eraseDue({ ...w, today: "2027-07-14" }).aiReads[0].fixes[0].said).toBeUndefined();
});

it("기록이 없던 때의 저장도 연다", () => {
  const old = { ...saesol } as Partial<Workplace>;
  delete old.aiReads;
  expect(upgrade(old as Workplace).aiReads).toEqual([]);
  expect(fixesOf(EMPTY_REPLY, EMPTY_REPLY, "", saesol.shifts, "가")).toEqual([]);
});
