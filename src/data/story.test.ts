import { describe, expect, it } from "vitest";
import { funnelOf, reportRows } from "@/domain/report";
import { countSeats, totalGap } from "@/domain/seats";
import { tasksOf } from "@/domain/today";
import { toNotify } from "@/domain/messages";
import { ERASED_NAME } from "@/domain/privacy";
import { decline } from "@/state/actions";
import { saesol } from "./saesol";
import { advanceTo } from "./story";

const jan22 = advanceTo("2027-01-22")(saesol);
const jan29 = advanceTo("2027-01-29")(saesol);
const feb8 = advanceTo("2027-02-08")(saesol);
const counts = (w: typeof saesol) => funnelOf(w).map((f) => f.count);

describe("날짜 넘기기", () => {
  it("1월 14일의 할 일은 10가지다", () => {
    expect(tasksOf(saesol, "부소장").map((t) => t.name)).toEqual(["윤가온", "5명", "문하람", "노다온", "배이솔", "서라온", "차은결", "류새봄", "임도담", "지안서"]);
  });
  it("1월 22일에는 18명이 면접에 왔고 14명에게 결과를 알려야 한다", () => {
    expect(counts(jan22)).toEqual([50, 38, 24, 18, 6]);
    const results = toNotify(jan22).map((a) => a.outcome!.result);
    expect(["합격", "보류", "불합격"].map((r) => results.filter((x) => x === r).length)).toEqual([2, 5, 7]);
  });
  it("1월 29일에는 빈자리가 모두 정해지고 지운 사람도 수에는 남는다", () => {
    expect(counts(jan29)).toEqual([50, 38, 24, 18, 6]);
    expect(totalGap(countSeats(jan29))).toBe(0);
    expect(reportRows(jan29).map((r) => [r.name, r.now, r.coming])).toEqual([
      ["D", 38, ["서라온", "류새봄"]], ["A", 15, ["문하람"]], ["B", 4, []], ["E", 25, []], ["N", 13, ["노다온", "차은결"]],
    ]);
    expect(jan29.staff.find((p) => p.name === "한이든")?.shift).toBe("D");
  });
  it("지운 지원자의 이름은 어디에도 남지 않는다", () => {
    const gone = saesol.applicants.filter((a) => jan29.applicants.find((b) => b.id === a.id)?.name === ERASED_NAME && !a.keepConsent);
    expect(gone.length).toBeGreaterThan(5);
    const rest = JSON.stringify({ ...jan29, pastRecords: [] });
    expect(gone.filter((a) => rest.includes(a.name))).toEqual([]);
  });
  it("2월 8일에는 그만둔 자리 하나가 빈다", () => {
    expect(countSeats(feb8).filter((s) => s.gap).map((s) => [s.shift.id, s.gap])).toEqual([["D", 1]]);
    expect(feb8.pastRecords.filter((p) => p.result === "보류" && p.shifts?.includes("D")).map((p) => p.name).sort()).toEqual(["민서우", "임도담", "정마루", "하늘찬"]);
  });
  it("사용자가 먼저 정한 것은 바꾸지 않는다", () => {
    const spring = saesol.applicants.find((a) => a.name === "류새봄")!;
    const mine = decline(spring.id, "보류", "직접 정함", { at: "2027-01-14 10:00", who: "권이안 부소장" })(saesol);
    expect(advanceTo("2027-01-22")(mine).applicants.find((a) => a.id === spring.id)?.outcome?.reason).toBe("직접 정함");
  });
});
