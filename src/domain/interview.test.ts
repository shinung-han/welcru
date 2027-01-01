import { expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { upgrade } from "@/data/upgrade";
import { addInterviewTime, openDate, removeInterviewTime, resetDates, setDateTimes, setDayOff, setWeeklyTimes } from "@/state/actions";
import { bookedClosed, freeTimes, isOpen, openSlots } from "./interview";
import type { Workplace } from "./types";

const SAT = "2027-01-23";
const MON = "2027-02-15";

it("주말은 기본이 쉼이고 연 날짜에만 잡을 수 있다", () => {
  expect(freeTimes(saesol, SAT)).toEqual([]);
  const w = setDateTimes(SAT, ["10:00"], true)(saesol);
  expect(isOpen(w, { on: SAT, at: "10:00" })).toBe(true);
  expect(freeTimes(w, "2027-01-30")).toEqual([]);
  expect(openSlots(w, 1, SAT)[0]).toEqual({ on: SAT, at: "10:00" });
  expect(freeTimes(openDate(SAT)(saesol), SAT).length).toBeGreaterThan(1);
});

it("한 날짜만 닫으면 다음 주 같은 요일은 그대로이고, 기본을 바꿔도 따로 정한 날은 남는다", () => {
  const w = setDateTimes(MON, ["10:00"], false)(saesol);
  expect([isOpen(w, { on: MON, at: "10:00" }), isOpen(w, { on: "2027-02-22", at: "10:00" })]).toEqual([false, true]);
  const opened = setWeeklyTimes("토", ["10:00"], false)(setDateTimes(SAT, ["10:00"], true)(saesol));
  expect(isOpen(opened, { on: SAT, at: "10:00" })).toBe(true);
  expect(setDateTimes(MON, ["10:00"], true)(w).interviewTimes.changes).toEqual({});
  expect(resetDates([MON])(setDayOff(MON, "휴가")(w)).interviewTimes).toMatchObject({ changes: {}, daysOff: [] });
});

it("쉬는 날을 열면 전에 닫아 둔 칸은 그대로 닫혀 있다", () => {
  const w = openDate(MON)(setDayOff(MON, "")(setDateTimes(MON, ["10:00"], false)(saesol)));
  expect(freeTimes(w, MON)).toEqual(["10:30", "11:00", "13:00", "14:00", "14:30"]);
});

it("시각을 더하면 모두 쉼이고, 지우면 따로 정한 것도 지운다", () => {
  const w = addInterviewTime("16:00")(saesol);
  expect(freeTimes(w, MON)).not.toContain("16:00");
  const one = setDateTimes(MON, ["16:00"], true)(w);
  expect(freeTimes(one, MON)).toContain("16:00");
  expect(removeInterviewTime("16:00")(one).interviewTimes).toEqual(saesol.interviewTimes);
});

it("이미 잡힌 시간을 닫아도 면접은 남고 알려 준다", () => {
  const a = saesol.applicants.find((x) => x.interview && !x.outcome && x.interview.on > saesol.today && isOpen(saesol, x.interview))!;
  const w = setDateTimes(a.interview!.on, [a.interview!.at], false)(saesol);
  expect(bookedClosed(saesol)).toEqual([]);
  expect(bookedClosed(w).map((x) => x.a.id)).toEqual([a.id]);
  expect(w.applicants).toBe(saesol.applicants);
});

it("평일만 정하던 때의 저장은 주말을 쉼으로 채우고 닫아 둔 칸을 지킨다", () => {
  const { times } = saesol.interviewTimes;
  const old = { ...saesol, interviewTimes: { times, closed: ["월 10:00"], minutes: 20 } } as unknown as Workplace;
  const w = upgrade(old);
  expect(w.interviewTimes).toMatchObject({ changes: {}, minutes: 20 });
  expect([isOpen(w, { on: MON, at: "10:00" }), isOpen(w, { on: MON, at: "10:30" }), isOpen(w, { on: SAT, at: "10:30" })]).toEqual([false, true, false]);
});
