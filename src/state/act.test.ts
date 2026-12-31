import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { toggleEntry, record } from "@/domain/history";
import { smsLink, waitingFor, wasAsked, writeMessage } from "@/domain/messages";
import { nextStep } from "@/domain/next-step";
import { clashesWith, freeTimes, nextWorkday, openSlots } from "@/domain/interview";
import { repair } from "@/domain/repair";
import { isFresh, tasksOf } from "@/domain/today";
import { answerInterview, decline, draftMessage, forEach, markSent, moveInterview, postponeInterview, proposeInterview, reopen, saveReply, setDayOff } from "./actions";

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

describe("면접 일정", () => {
  const { id } = fresh[0];
  const other = fresh[1].id;
  const slot = { on: "2027-01-23", at: "11:00" };
  const booked = proposeInterview(id, slot)(saesol);
  const sent = markSent(waitingFor(booked, id)!.id, "문구", stamp)(booked);

  it("30분 안에 겹치는 사람을 알려 주고, 본인은 빼고 센다", () => {
    expect(clashesWith(booked, { ...slot, at: "11:20" }, other).map((a) => a.id)).toEqual([id]);
    expect(clashesWith(booked, { ...slot, at: "11:30" }, other)).toEqual([]);
    expect(clashesWith(booked, slot, id)).toEqual([]);
  });

  it("한꺼번에 잡을 때 설 연휴와 볼 수 없는 날은 건너뛴다", () => {
    expect(nextWorkday("2027-02-05")).toBe("2027-02-10");
    const closed = setDayOff("2027-02-10", "휴가")(saesol);
    expect(openSlots(closed, 1, "2027-02-06")[0].on).toBe("2027-02-11");
    expect(freeTimes(closed, "2027-02-10")).toEqual([]);
    expect(freeTimes(setDayOff("2027-02-10", null)(closed), "2027-02-10").length).toBeGreaterThan(0);
  });

  it("새 날짜로 옮기면 바뀐 문구가 준비되고 원래 일정이 남는다", () => {
    const moved = moveInterview(id, { on: "2027-01-27", at: "14:00" }, true, stamp)(sent);
    expect(find(moved, id).interview).toMatchObject({ on: "2027-01-27", reply: "참석", movedFrom: "2027-01-23 11:00" });
    expect(waitingFor(moved, id)?.text).toContain("1월 27일");
    // 아직 보내지 않은 시간은 지원자가 모르므로 바뀐 일정이 아니다.
    expect(find(moveInterview(id, { on: "2027-01-27", at: "14:00" }, false, stamp)(booked), id).interview?.movedFrom).toBeUndefined();
  });

  it("미정이면 시간을 비우고 정한 날에 할 일로 나오며, 다시 제안하면 이어진다", () => {
    const later = postponeInterview(id, { from: "2027-01-25", wish: "다다음 주 이후" }, stamp)(sent);
    expect(clashesWith(later, slot)).toEqual([]);
    const inGroup = (w: typeof saesol) => tasksOf(w, "부소장").some((t) => t.group === "면접 일정 다시 잡기" && t.name === find(w, id).name);
    expect(inGroup(later)).toBe(false);
    expect(inGroup({ ...later, today: "2027-01-25" })).toBe(true);
    const again = proposeInterview(id, { on: "2027-01-28", at: "11:00" })(later);
    expect(find(again, id)).toMatchObject({ later: undefined, interview: { movedFrom: "2027-01-23 11:00" } });
  });

  it("답이 없으면 다시 묻는 문자를 준비한다", () => {
    const silent = answerInterview(id, "답 없음", stamp)(sent);
    expect(find(silent, id).interview).toMatchObject({ reply: "기다림", silentOn: saesol.today });
    expect(waitingFor(silent, id)).toBeDefined();
  });

  it("보류하며 정한 날이 되면 다시 볼 지원자로 나온다", () => {
    const held = decline(id, "보류", "빈자리가 없음", stamp, "2027-01-28")(saesol);
    expect(tasksOf(held, "부소장").some((t) => t.group === "다시 볼 지원자")).toBe(false);
    expect(tasksOf({ ...held, today: "2027-01-28" }, "부소장").some((t) => t.group === "다시 볼 지원자")).toBe(true);
  });
});
