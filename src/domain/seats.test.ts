import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { addDays, isWeekend } from "./dates";
import { activeSwapOf, matchApplicant } from "./matching";
import { countDay, countSeats, planOf, staffOn, totalGap } from "./seats";
import { workingStaff } from "./staff";
import type { SwapCase, Workplace } from "./types";

const find = <T extends { name: string }>(list: T[], name: string): T => {
  const hit = list.find((x) => x.name === name);
  if (!hit) throw new Error(`${name} 없음`);
  return hit;
};
const gaps = (w: Workplace, plan = {}) =>
  Object.fromEntries(countSeats(w, plan).map((s) => [s.shift.id, s.gap]));
const tally = (w: Workplace) => {
  const count: Record<string, number> = {};
  for (const a of w.applicants) {
    const { status } = matchApplicant(a, w);
    count[status] = (count[status] ?? 0) + 1;
  }
  return count;
};
const swapFor = (applicant: string, staff: string, status: SwapCase["status"]): SwapCase => ({
  id: `swap-${applicant}`,
  applicantId: find(saesol.applicants, applicant).id,
  staffId: find(saesol.staff, staff).id,
  from: "E", to: "D", status,
});

describe("가상 사업장", () => {
  it("근무자 96명, 지원자 50명이고 이름이 겹치지 않는다", () => {
    expect(workingStaff(saesol)).toHaveLength(96);
    expect(saesol.applicants).toHaveLength(50);
    const names = [...saesol.staff, ...saesol.applicants, ...saesol.hires.filter((h) => !h.staffId)].map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("지원자 50명이 상태별로 빠짐없이 나뉜다", () => {
    expect(tally(saesol)).toEqual({
      "바로 배치 가능": 25, "결과 정해짐": 7, "자리 조정 필요": 4, "답을 기다리는 중": 12, "맞는 자리 없음": 2,
    });
    expect(saesol.applicants.filter((a) => a.pastId)).toHaveLength(4);
  });

  it("근무표에서 누구나 월요일부터 일요일 사이에 하루는 쉰다", () => {
    for (let monday = "2027-01-04"; monday <= "2027-01-25"; monday = addDays(monday, 7)) {
      const work = new Map<string, number>();
      for (let d = 0; d < 7; d += 1)
        for (const s of saesol.shifts)
          for (const p of staffOn(saesol, s.id, addDays(monday, d))) work.set(p.id, (work.get(p.id) ?? 0) + 1);
      expect(Math.max(...work.values())).toBeLessThanOrEqual(6);
    }
  });
});

describe("빈자리", () => {
  it("정원 100명에서 6명이 비고 E는 채워져 있다", () => {
    expect(gaps(saesol)).toEqual({ D: 3, A: 1, B: 0, E: 0, N: 2 });
    expect(totalGap(countSeats(saesol))).toBe(6);
  });

  it("퇴사를 철회하면 빈자리가 줄어든다", () => {
    const staff = saesol.staff.map((p) => (p.name === "유하진" ? { ...p, lastDay: undefined } : p));
    expect(gaps({ ...saesol, staff }).N).toBe(1);
  });

  it("한이든이 D로 옮기고 E에 한 명이 오면 5명이 빈다", () => {
    expect(gaps(saesol, planOf([swapFor("윤가온", "한이든", "동의")]))).toEqual({ D: 2, A: 1, B: 0, E: 0, N: 2 });
  });

  it("정원보다 많아도 빈자리는 음수가 되지 않는다", () => {
    expect(gaps(saesol, { joins: [{ shift: "E", dept: "dept-1" }] }).E).toBe(0);
  });
});

describe("날짜별 인원", () => {
  const [D, , , E, N] = saesol.shifts;
  it("입사일과 마지막 근무일을 그날까지 센다", () => {
    expect(["2027-01-15", "2027-01-18", "2027-01-22", "2027-01-25"].map((d) => countDay(saesol, D, d)).map((x) => [x.have, x.gap]))
      .toEqual([[38, 2], [39, 1], [39, 1], [38, 2]]);
  });
  it("주말은 주말 정원과 비교한다", () => {
    expect(isWeekend("2027-01-16")).toBe(true);
    expect(countDay(saesol, D, "2027-01-16")).toEqual({ have: 10, need: 10, gap: 0 });
    expect(countDay(saesol, N, "2027-01-17")).toEqual({ have: 3, need: 4, gap: 1 });
  });
  it("읽지 못한 칸은 세지 않는다", () => {
    expect(countDay(saesol, E, "2027-01-09")).toEqual({ have: 5, need: 6, gap: 1 });
  });
});

describe("자리 맞추기", () => {
  const eOnly = find(saesol.applicants, "윤가온");
  const others = saesol.applicants.filter(
    (a) => a.id !== eOnly.id && matchApplicant(a, saesol).status === "자리 조정 필요",
  );

  it("희망을 먼저 말한 근무자부터 보여 준다", () => {
    const match = matchApplicant(eOnly, saesol);
    expect(match.status === "자리 조정 필요" && match.swaps.map((s) => [s.staff.name, s.from, s.to]))
      .toEqual([["한이든", "E", "D"], ["지안서", "E", "D"]]);
  });

  it("다른 지원자의 조정에 들어간 근무자는 빠지고, 거절한 건은 막지 않는다", () => {
    const names = (status: SwapCase["status"]) => {
      const m = matchApplicant(others[0], { ...saesol, swaps: [swapFor("윤가온", "한이든", status)] });
      return m.status === "자리 조정 필요" && m.swaps.map((s) => s.staff.name);
    };
    expect(names("묻는 중")).toEqual(["지안서"]);
    expect(names("거절")).toEqual(["한이든", "지안서"]);
  });

  it("두 근무자가 모두 정해지면 나머지 E 지원자는 맞는 자리가 없다", () => {
    const second = { ...swapFor("윤가온", "지안서", "승인"), id: "swap-2", applicantId: others[0].id };
    const w = { ...saesol, swaps: [swapFor("윤가온", "한이든", "승인"), second] };
    expect(matchApplicant(others[1], w)).toEqual({ status: "맞는 자리 없음", reason: "시간대" });
    expect(matchApplicant(eOnly, w).status).toBe("자리 조정 필요");
    expect(activeSwapOf(eOnly.id, w)?.status).toBe("승인");
  });

  it("늦게 시작하거나 출근할 수 없으면 그 이유를 알려 준다", () => {
    expect(matchApplicant(find(saesol.applicants, "하도윤"), saesol))
      .toEqual({ status: "맞는 자리 없음", reason: "시작일" });
    const base = find(saesol.applicants, "하늘찬");
    const far = { ...base, answers: { ...base.answers!, cannotReach: ["D"] } };
    expect(matchApplicant(far, saesol)).toEqual({ status: "맞는 자리 없음", reason: "출근" });
  });
});
