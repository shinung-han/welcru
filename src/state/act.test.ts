import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { toggleEntry, record } from "@/domain/history";
import { smsLink, waitingFor, wasAsked, writeMessage } from "@/domain/messages";
import { nextStep } from "@/domain/next-step";
import { openSlots } from "@/domain/interview";
import { repair } from "@/domain/repair";
import { isFresh } from "@/domain/today";
import { answerInterview, decline, draftMessage, forEach, markSent, proposeInterview, reopen, saveReply } from "./actions";

const stamp = { at: "2027-01-14 10:00", who: "부소장" };
const fresh = saesol.applicants.filter((a) => isFresh(a, saesol));
const find = (w: typeof saesol, id: string) => w.applicants.find((a) => a.id === id)!;

describe("새 지원자 처리", () => {
  it("면접 전에 여러 명을 불합격으로 정하고 되돌린다", () => {
    const next = forEach(fresh, (a) => decline(a.id, "불합격", "가능한 시간이 맞지 않음", stamp))(saesol);
    expect(fresh.every((a) => find(next, a.id).outcome?.result === "불합격")).toBe(true);
    const logged = record(saesol, next, { at: stamp.at, who: stamp.who, kind: "결정", text: "정함" }, false);
    expect(toggleEntry(logged, logged.log[0].id).applicants).toEqual(saesol.applicants);
  });

  it("면접을 잡았다가 정리하면 시간이 비고, 다시 검토하면 약속도 없다", () => {
    const [a, b] = fresh;
    const slot = openSlots(saesol, 1)[0];
    const booked = proposeInterview(a.id, slot)(saesol);
    expect(openSlots(booked, 1)[0]).not.toEqual(slot);
    const dropped = decline(a.id, "보류", "자리 없음", stamp)(booked);
    expect(openSlots(dropped, 1)[0]).toEqual(slot);
    expect(waitingFor(dropped, a.id)).toBeUndefined();
    expect(find(reopen(a.id, stamp)(dropped), a.id)).toMatchObject({ outcome: undefined, interview: undefined });
    expect(b).toBeDefined();
  });

  it("질문을 보냈다고 표시하고 답을 적으면 다음 할 일이 이어진다", () => {
    const { id } = fresh[0];
    const drafted = draftMessage(id, "답 부탁")(saesol);
    expect(nextStep(find(drafted, id), drafted).action).toMatchObject({ mode: "문자" });
    const sent = markSent(waitingFor(drafted, id)!.id, "고친 문구", stamp)(drafted);
    expect(wasAsked(sent, id)).toBe(true);
    expect(sent.messages.at(-1)).toMatchObject({ text: "고친 문구", sentAt: stamp.at });
    const answered = saveReply(id, { shifts: ["D"], cannotReach: [], weekend: "격주", canStartOn: saesol.today, experience: null }, true, "D 가능", stamp)(sent);
    expect(nextStep(find(answered, id), answered).action).toMatchObject({ mode: "면접" });
  });

  it("전화로 온다고 들으면 보내기 전 면접 문자를 지운다", () => {
    const { id } = fresh[0];
    const next = answerInterview(id, "참석", stamp)(proposeInterview(id, openSlots(saesol, 1)[0])(saesol));
    expect(find(next, id).interview?.reply).toBe("참석");
    expect(waitingFor(next, id)).toBeUndefined();
  });
});

it("문자는 답장을 받는 문구이고, 문자 앱 주소에 번호와 문구가 들어간다", () => {
  const text = writeMessage("답 부탁", fresh[0], saesol);
  expect(text).toContain("답장해 주세요");
  expect(smsLink("010-0000-0001", "안녕 & 1", false)).toBe(`sms:01000000001&body=${encodeURIComponent("안녕 & 1")}`);
});

it("전에 저장한 링크용 문구는 답장용으로 바꾼다", () => {
  const old = { ...saesol, messages: saesol.messages.map((m) => (m.sentAt ? m : { ...m, text: "아래에서 알려 주세요." })) };
  expect(repair(old).messages.some((m) => m.text.includes("아래에서"))).toBe(false);
});
