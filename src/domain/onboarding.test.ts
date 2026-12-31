import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { advanceTo } from "@/data/story";
import { setStartDate, setTraining } from "@/state/actions";
import { defaultStart, stageOf, stepsOf, trainingDays, trainingOf } from "./onboarding";
import { repair } from "./repair";
import { countSeats, totalGap } from "./seats";
import { workingStaff } from "./staff";
import { tasksOf } from "./today";
import type { Hire, Workplace } from "./types";

const hire = (w: Workplace, name: string) => w.hires.find((h) => h.name === name)!;
const sol = hire(saesol, "구해솔"), aram = hire(saesol, "민아람");

describe("교육과 발령", () => {
  it("교육은 주말을 뺀 5일이고 발령일은 그다음 평일이다", () => {
    expect(trainingOf({ trainOn: "2027-01-21", startsOn: null })).toEqual({ from: "2027-01-21", to: "2027-01-27" });
    expect(defaultStart("2027-01-18", "2027-01-14")).toBe("2027-01-25");
    expect(defaultStart("2027-01-04", "2027-01-14")).toBeNull();
    expect(stageOf(sol, saesol.today)).toEqual({ stage: "교육 중", day: 4 });
  });
  it("교육 날짜를 바꾸면 겹치는 발령일만 뒤로 옮긴다", () => {
    expect(hire(setTraining(sol.id, "2027-01-18")(saesol), "구해솔").startsOn).toBe("2027-01-25");
    const gap = setStartDate(sol.id, "2027-01-28")(saesol);
    expect(hire(setTraining(sol.id, "2027-01-11", "2027-01-14")(gap), "구해솔").startsOn).toBe("2027-01-28");
    expect(trainingDays({ ...sol, trainEnd: "2099-01-01" }).length).toBe(60);
  });
  it("지난 날짜로 발령하면 근무자가 되고, 앞날로 되돌리면 다시 준비하는 사람이 된다", () => {
    const past = setStartDate(sol.id, "2026-12-28")(saesol);
    const h = hire(past, "구해솔");
    expect(workingStaff(past)).toHaveLength(97);
    expect(past.roster.cells[h.staffId!][0]).toEqual({ shift: "D" });
    expect(totalGap(countSeats(past))).toBe(totalGap(countSeats(saesol)));
    const back = setStartDate(sol.id, "2027-01-20")(past);
    expect([back.staff, back.roster.cells, hire(back, "구해솔").staffId]).toEqual([saesol.staff, saesol.roster.cells, undefined]);
  });
  it("이미 일하는 사람의 발령일도 고칠 수 있다", () => {
    const w = setStartDate(aram.id, "2027-01-06")(saesol);
    expect(hire(w, "민아람").startsOn).toBe("2027-01-06");
    expect(w.roster.cells[aram.staffId!].slice(0, 5).every((c) => "off" in c)).toBe(true);
    expect(workingStaff(w)).toHaveLength(96);
  });
  it("함께 옮긴 근무자도 발령을 미루면 돌아온다", () => {
    const w = advanceTo("2027-01-29")(saesol);
    expect(w.staff.find((p) => p.name === "한이든")?.shift).toBe("D");
    const back = setStartDate(hire(w, "윤가온").id, "2027-02-03")(w);
    expect(back.staff.find((p) => p.name === "한이든")?.shift).toBe("E");
    expect(totalGap(countSeats(back))).toBe(0);
    expect(setStartDate(hire(w, "윤가온").id, "2027-01-29")(back).staff.find((p) => p.name === "한이든")?.shift).toBe("D");
  });
  it("교육 기간이 없던 때에 저장한 자료도 할 일이 갑자기 늘지 않는다", () => {
    const old: Hire = { ...aram, trainOn: undefined, done: { 서류: "2026-12-16", "고객사 등록": "2026-12-17", "본사 등록": "2026-12-18", "업무 교육": "2026-12-21", "위치 교육": "2026-12-24", "7일째": "2026-12-28", "14일째": "2027-01-04" } };
    const w = repair({ ...saesol, hires: [{ ...sol, trainOn: undefined }, old] });
    expect(stepsOf(w.hires[1], w.today).filter((s) => s.late)).toEqual([]);
    expect(tasksOf(w, "부소장")).toHaveLength(10);
  });
});
