import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { matchApplicant } from "./matching";
import { countOn, countSeats, totalGap } from "./seats";
import type { Applicant, Workplace } from "./types";

const find = <T extends { name: string }>(list: T[], name: string): T => {
  const hit = list.find((x) => x.name === name);
  if (!hit) throw new Error(`${name} 없음`);
  return hit;
};
const gaps = (w: Workplace, plan = {}) =>
  Object.fromEntries(countSeats(w, plan).map((s) => [s.shift.id, s.gap]));

describe("가상 사업장", () => {
  it("근무자 96명, 지원자 50명이고 이름이 겹치지 않는다", () => {
    expect(saesol.staff).toHaveLength(96);
    expect(saesol.applicants).toHaveLength(50);
    const names = [...saesol.staff, ...saesol.applicants, ...saesol.hires].map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("시안과 같은 수로 지원자가 나뉜다", () => {
    const count: Record<string, number> = {};
    for (const a of saesol.applicants) {
      const { status } = matchApplicant(a, saesol);
      count[status] = (count[status] ?? 0) + 1;
    }
    expect(count).toEqual({
      "바로 배치 가능": 32,
      "자리 조정 필요": 4,
      "답을 기다리는 중": 12,
      "맞는 자리 없음": 2,
    });
    expect(saesol.applicants.filter((a) => a.appliedBefore)).toHaveLength(4);
  });
});

describe("빈자리", () => {
  it("정원 100명에서 6명이 비고 E는 채워져 있다", () => {
    expect(gaps(saesol)).toEqual({ D: 3, A: 1, E: 0, N: 2 });
    expect(totalGap(countSeats(saesol))).toBe(6);
  });

  it("퇴사를 철회하면 빈자리가 줄어든다", () => {
    const staff = saesol.staff.map((p) => (p.name === "유하진" ? { ...p, lastDay: undefined } : p));
    expect(gaps({ ...saesol, staff }).N).toBe(1);
  });

  it("한이든이 D로 옮기고 E에 한 명이 오면 5명이 빈다", () => {
    const plan = { moves: [{ staffId: find(saesol.staff, "한이든").id, to: "D" as const }], joins: ["E" as const] };
    expect(gaps(saesol, plan)).toEqual({ D: 2, A: 1, E: 0, N: 2 });
  });

  it("근무자만 옮기면 빈자리 수는 그대로다", () => {
    const plan = { moves: [{ staffId: find(saesol.staff, "한이든").id, to: "D" as const }] };
    expect(gaps(saesol, plan)).toEqual({ D: 2, A: 1, E: 1, N: 2 });
  });

  it("정원보다 많아도 빈자리는 음수가 되지 않는다", () => {
    expect(gaps(saesol, { joins: ["E"] }).E).toBe(0);
  });

  it("입사일과 마지막 근무일을 그날까지 센다", () => {
    expect(["2027-01-17", "2027-01-18", "2027-01-22", "2027-01-23"].map((d) => countOn(saesol, "D", d)))
      .toEqual([38, 39, 39, 38]);
  });
});

describe("자리 맞추기", () => {
  const eOnly = find(saesol.applicants, "윤가온");

  it("희망을 먼저 말한 근무자부터 보여 준다", () => {
    const match = matchApplicant(eOnly, saesol);
    expect(match).toMatchObject({ status: "자리 조정 필요" });
    if (match.status !== "자리 조정 필요") return;
    expect(match.swaps.map((s) => [s.staff.name, s.from, s.to]))
      .toEqual([["한이든", "E", "D"], ["지안서", "E", "D"]]);
  });

  it("옮기고 싶은 근무자가 없으면 맞는 자리가 없다", () => {
    const staff = saesol.staff.map((p) => ({ ...p, wish: undefined }));
    expect(matchApplicant(eOnly, { ...saesol, staff }))
      .toEqual({ status: "맞는 자리 없음", reason: "시간대" });
  });

  it("늦게 시작하거나 출근할 수 없으면 그 이유를 알려 준다", () => {
    expect(matchApplicant(find(saesol.applicants, "하도윤"), saesol))
      .toEqual({ status: "맞는 자리 없음", reason: "시작일" });
    const base = find(saesol.applicants, "하늘찬");
    const far: Applicant = { ...base, answers: { ...base.answers!, cannotReach: ["D"] } };
    expect(matchApplicant(far, saesol)).toEqual({ status: "맞는 자리 없음", reason: "출근" });
  });
});
