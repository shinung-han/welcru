import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { record, toggleEntry } from "@/domain/history";
import { basicMessage, usageOf, valuesOf, writeMessage } from "@/domain/messages";
import { blank, fill, holesIn } from "@/domain/templates";
import { advanceTo } from "@/data/story";
import type { Workplace } from "@/domain/types";
import { accept, addApplicants, canRemove, decline, draftMessage, removeApplicants, removeTemplate, saveTemplate, setFirstTemplate, type Change } from "./actions";

const stamp = { at: "2027-01-14 10:00", who: "권이안 부소장" };
const act = (w: Workplace, change: Change) => record(w, change(w), { ...stamp, kind: "지원자", text: "바꿈" }, false);
const open = saesol.applicants.filter((a) => !a.outcome);

describe("지원자 삭제", () => {
  it("여러 명을 지우고 되돌리면 문자와 순서까지 처음과 같다", () => {
    const ids = [1, 2, 5, 20].map((i) => saesol.applicants[i].id).concat(saesol.messages.map((m) => m.applicantId));
    const done = act(saesol, removeApplicants(ids));
    expect(done.applicants.some((a) => ids.includes(a.id) && canRemove(a, saesol))).toBe(false);
    expect(done.messages.length).toBeLessThan(saesol.messages.length);
    const back = toggleEntry(done, done.log[0].id);
    expect({ ...back, log: [] }).toEqual({ ...saesol, log: [] });
    expect(toggleEntry(back, back.log[0].id).applicants).toEqual(done.applicants);
  });
  it("지운 사람의 번호를 새 지원자가 이어 쓰지 않아 뒤에도 되돌릴 수 있다", () => {
    const person = { postingId: saesol.postings[0].id, name: "새 사람", phone: "010-0000-9999", note: "" };
    const added = act(saesol, addApplicants([person]));
    const gone = act(added, removeApplicants([added.applicants[0].id]));
    const again = act(gone, addApplicants([{ ...person, name: "다음 사람" }]));
    expect(again.applicants[0].id).not.toBe(added.applicants[0].id);
    expect(toggleEntry(again, gone.log[0].id).applicants.some((a) => a.name === "새 사람")).toBe(true);
  });
  it("모두 지운 뒤 날짜를 넘겨도 멈추지 않고, 7일이 지나면 되돌릴 값과 이름도 지운다", () => {
    const gone = act(saesol, removeApplicants(saesol.applicants.map((a) => a.id)));
    const later = advanceTo("2027-02-08")(gone);
    expect(later.today).toBe("2027-02-08");
    expect(JSON.stringify(later.log)).not.toContain(saesol.applicants[0].phone);
  });
  it("합격해 입사를 준비하는 사람은 지우지 않는다", () => {
    const w = accept(open[0].id, { shift: saesol.shifts[0].id, startsOn: null, reason: "좋음" }, stamp)(saesol);
    expect(removeApplicants([open[0].id])(w)).toBe(w);
  });
});

describe("저장한 문자 문구", () => {
  const [a, b] = open.filter((x) => !x.answers);
  it("한 사람에게 쓴 문구를 저장하면 다른 사람의 이름으로 채운다", () => {
    const text = `${a.name} 님, 반갑습니다. ${basicMessage("답 부탁", a, saesol)}`;
    const saved = blank(text, valuesOf(a, saesol));
    expect(saved).not.toContain(a.name);
    expect(fill(saved, valuesOf(b, saesol))).toBe(`${b.name} 님, 반갑습니다. ${basicMessage("답 부탁", b, saesol)}`);
  });
  it("먼저 쓰기로 정한 문구로 여러 명의 문자를 만들고, 지우면 기본 문구로 돌아간다", () => {
    const use = usageOf("답 부탁", a);
    let w = saveTemplate(use, "짧게", "[이름] 님, 일할 수 있는 시간을 알려 주세요.")(saesol);
    w = setFirstTemplate(w.templates![0].id, true)(w);
    expect(draftMessage(b.id, "답 부탁")(w).messages.at(-1)!.text).toBe(`${b.name} 님, 일할 수 있는 시간을 알려 주세요.`);
    expect(saveTemplate(use, "짧게", "바꿈")(w).templates).toHaveLength(1);
    expect(writeMessage("답 부탁", b, removeTemplate(w.templates![0].id)(w))).toBe(basicMessage("답 부탁", b, w));
  });
  it("합격 문구는 불합격한 사람에게 쓰이지 않고, 채울 값이 없으면 기본 문구를 쓴다", () => {
    const no = decline(a.id, "불합격", "시간이 맞지 않음", stamp)(saesol);
    const person = no.applicants.find((x) => x.id === a.id)!;
    expect(usageOf("결과 안내", person)).toBe("불합격 안내");
    let w = saveTemplate("불합격 안내", "잘못 쓴 문구", "[이름] 님, [발령일]에 봅니다.")(no);
    w = setFirstTemplate(w.templates![0].id, true)(w);
    expect(holesIn(fill(w.templates![0].text, valuesOf(person, w)))).toEqual(["[발령일]"]);
    expect(writeMessage("결과 안내", person, w)).toBe(basicMessage("결과 안내", person, w));
  });
});
