import { describe, expect, it } from "vitest";
import { pastReports, saesol } from "@/data/saesol";
import { advanceTo } from "@/data/story";
import { upgrade } from "@/data/upgrade";
import { conclusionOf, draftReport, factsOf } from "@/domain/report";
import type { Workplace } from "@/domain/types";
import { accept, saveReport, setLeaving } from "./actions";

const stamp = { at: "2027-01-14 10:00", who: "도하진 소장" };
const save = (w: Workplace) => saveReport({ ...draftReport(w), savedAt: stamp.at, facts: factsOf(w) })(w);

describe("주간 보고", () => {
  it("지난 보고와 견줘 빈자리와 까닭을 적는다", () => {
    expect(pastReports.map((r) => [r.from, r.facts!.gap])).toEqual([["2027-01-04", 6], ["2026-12-28", 5]]);
    expect(pastReports[0].facts!.causes).toEqual(["퇴사: 남도현 님의 퇴사가 정해져 1자리가 더 비었습니다."]);
    expect(conclusionOf(pastReports[0].facts!)).toBe("빈자리가 지난주보다 1명 늘어 6명입니다");
    expect(conclusionOf(factsOf(saesol))).toBe("빈자리는 지난주와 같은 6명입니다");
    const p = saesol.staff.find((x) => x.name === "도지오")!;
    const a = saesol.applicants.find((x) => x.name === "임도담")!;
    const w = accept(a.id, { shift: "D", dept: "dept-1", startsOn: null, reason: "" }, stamp)(setLeaving(p.id, "2027-01-29", "")(saesol));
    expect(factsOf(w).causes).toEqual(["퇴사: 도지오 님의 퇴사가 정해져 1자리가 더 비었습니다.", "입사: 임도담 님의 입사가 정해져 1자리를 채웁니다."]);
  });
  it("저장한 보고는 뒤에 기록이 바뀌어도 그때 숫자다", () => {
    const later = advanceTo("2027-01-22")(save(saesol));
    expect(later.reports.find((r) => r.from === "2027-01-11")!.facts!.gap).toBe(6);
    expect(factsOf(later)).toMatchObject({ gap: 0, last: { gap: 6, label: "지난주" } });
    expect(conclusionOf(factsOf(later))).toBe("빈자리가 지난주보다 6명 줄어 모두 채워집니다");
  });
  it("합격하지 않은 지원자의 이름은 남기지 않는다", () => {
    const w = save(advanceTo("2027-02-08")(saesol));
    const text = JSON.stringify(w.reports);
    const others = saesol.applicants.filter((a) => !w.hires.some((h) => h.applicantId === a.id)).map((a) => a.name);
    expect(others.filter((n) => text.includes(n))).toEqual([]);
  });
  it("글만 저장하던 때의 자료를 열면 견줄 예시 보고를 채운다", () => {
    const old = { ...saesol, reports: [{ ...draftReport(saesol), savedAt: stamp.at }] };
    expect(upgrade(old).reports).toHaveLength(3);
    expect(upgrade(upgrade(old))).toEqual(upgrade(old));
  });
});
