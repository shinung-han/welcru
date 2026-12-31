import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { decline, eraseApplicant, setWaiting } from "@/state/actions";
import { canToggle, record, toggleEntry } from "./history";
import { acceptAiSort, findUnfair, sortMemo } from "./memo";
import type { Workplace } from "./types";

const at = "2027-01-14 10:00";
const who = "권이안 부소장";
const act = (w: Workplace, change: (w: Workplace) => Workplace, text = "바꿈") =>
  record(w, change(w), { at, who, kind: "결정", text }, false);
const person = saesol.applicants.find((a) => a.name === "류새봄")!;
const find = (w: Workplace) => w.applicants.find((a) => a.id === person.id)!;

describe("되돌리기", () => {
  const done = act(saesol, decline(person.id, "보류", "주말 근무가 어려움", { at, who }));
  it("되돌리면 처음과 같고 다시 적용할 수 있다", () => {
    const undone = toggleEntry(done, done.log[0].id);
    expect({ ...undone, log: [] }).toEqual({ ...saesol, log: [] });
    expect(undone.log[0].undone).toBe(true);
    expect(find(toggleEntry(undone, undone.log[0].id)).outcome?.result).toBe("보류");
  });
  it("뒤에 같은 기록이 또 바뀌면 되돌릴 수 없다", () => {
    const later = act(done, setWaiting(person.id, true));
    expect(canToggle(later, later.log[1])).toBe(false);
    expect(toggleEntry(later, later.log[1].id)).toBe(later);
  });
  it("개인정보를 지우면 변경 기록에서도 이름과 되돌릴 값이 사라진다", () => {
    const named = act(done, setWaiting(person.id, true), `${person.name} 님을 대기 명단에 둠`);
    expect(JSON.stringify(eraseApplicant(person.id)(named).log)).not.toContain(person.name);
  });
});

describe("면접 메모", () => {
  const memo = "손님이 화를 내면 끝까지 들었다고 함. 인상이 좋음. 지각한 적은 거의 없다고 함. 커피를 좋아함.";
  it("문장을 그대로 항목에 넣고, 모르는 문장은 사람에게 맡긴다", () => {
    expect(sortMemo(memo).map((s) => s.item)).toEqual(["고객 응대", "약속과 시간", null]);
    expect(findUnfair(memo)).toEqual(["인상이 좋음."]);
  });
  it("AI가 메모에 없는 문장이나 항목을 만들면 받지 않는다", () => {
    const got = acceptAiSort(memo, [{ text: "커피를 좋아함.", item: "성격" }, { text: "성실해 보임.", item: "업무 이해" }]);
    expect(got.map((s) => s.text)).toHaveLength(3);
    expect(got.every((s) => s.item === null)).toBe(true);
  });
});
