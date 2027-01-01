import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { upgrade } from "@/data/upgrade";
import { applySettings, saveWorkLog } from "@/state/actions";
import { draftOf, setDeptIcon } from "./settings-draft";
import { deptIconOf } from "./dept-icon";
import type { Workplace } from "./types";
import { acceptAiRows, addMemoRows, newWorkLog, sortWorkMemo, withFacts, workFacts, workSheetText } from "./worklog";

describe("업무일지의 기록", () => {
  it("그날의 면접, 교육, 결정을 모으고 합격하지 않은 사람의 이름은 넣지 않는다", () => {
    const text = workFacts(saesol, "2027-01-13").map((f) => f.text).join("\n");
    expect(text).toMatch(/면접 \d+명 중 \d+명 참석/);
    expect(text).toContain("불합격 4명");
    for (const a of saesol.applicants.filter((x) => x.outcome?.on === "2027-01-13" && x.outcome.result !== "합격")) expect(text).not.toContain(a.name);
    expect(workFacts(saesol, saesol.today).map((f) => f.text).join("\n")).toContain("구해솔 님 교육 4일째");
    expect(workFacts(saesol, "2026-12-21").some((f) => f.id === "crew")).toBe(false);
  });
  it("기록이 바뀌면 손대지 않은 줄만 새로 쓰고, 고친 줄과 지운 줄은 그대로 둔다", () => {
    const d = newWorkLog(saesol, saesol.today);
    const [first, second] = d.rows;
    const rows = d.rows.filter((r) => r.id !== second.id).map((r) => (r.id === first.id ? { ...r, text: "고침" } : r));
    const next = withFacts(rows, [second.id], [{ id: first.id, section: first.section, text: "새 기록" }, { id: second.id, section: second.section, text: "새 기록" }, { id: "added", section: "채용", text: "새 지원자 2명" }]);
    expect(next.map((r) => r.text)).toEqual(["고침", "새 지원자 2명"]);
  });
  it("전에 저장한 자료에는 빈 목록을 채우고, 같은 날을 다시 저장하면 바꿔 둔다", () => {
    const old = { ...saesol } as Partial<Workplace>;
    delete old.worklogs;
    const w = upgrade(old as Workplace);
    const log = { ...newWorkLog(w, w.today), savedAt: "2027-01-14 17:00" };
    expect(saveWorkLog(log)(saveWorkLog(log)(w)).worklogs).toHaveLength(1);
  });
});

describe("메모 정리", () => {
  const memo = "오후에 이송 지연 민원 1건, 사과드림. 휠체어 2대 수리 맡김\n내일 소방 점검 있음";
  it("메모에 없는 숫자나 이름이 든 줄은 메모의 글로 되돌리고, 빠뜨린 문장은 더한다", () => {
    const rows = acceptAiRows(memo, [
      { section: "민원과 사고", text: "이송 지연 민원 1건 접수, 사과드림", from: "오후에 이송 지연 민원 1건, 사과드림." },
      { section: "업무 내용", text: "휠체어 3대 수리 의뢰함", from: "휠체어 2대 수리 맡김" },
      { section: "특이사항", text: "엘리베이터 고장", from: "엘리베이터 고장" },
    ], ["구해솔"]);
    expect(rows.map((r) => `${r.section}: ${r.text}`)).toEqual(["민원과 사고: 이송 지연 민원 1건 접수, 사과드림", "업무 내용: 휠체어 2대 수리 맡김", "예정 업무: 내일 소방 점검 있음"]);
    expect(acceptAiRows("민원 1건", [{ section: "민원과 사고", text: "구해솔 님 민원 1건", from: "민원 1건" }], ["구해솔"])[0].text).toBe("민원 1건");
  });
  it("AI 없이도 문장을 항목에 나누고, 복사한 글은 두 칸으로 나뉜다", () => {
    const text = workSheetText(addMemoRows([{ id: "row-1", section: "특이사항", text: "=합계\n\"확인\"" }], sortWorkMemo(memo)));
    expect(text.split("\n").map((l) => l.split("\t"))).toEqual([
      ["업무 내용", "휠체어 2대 수리 맡김"], ["민원과 사고", "오후에 이송 지연 민원 1건, 사과드림"], ["특이사항", "\"합계 \"\"확인\"\"\""], ["예정 업무", "내일 소방 점검 있음"],
    ]);
  });
});

it("부서 아이콘은 고르기 전에는 이름을 따르고, 고르면 저장해도 남는다", () => {
  const first = saesol.departments[0];
  const w = applySettings(setDeptIcon(first.id, "truck")(draftOf(saesol)))(saesol);
  expect([deptIconOf(first), deptIconOf(w.departments[0]), draftOf(w).depts[0].icon]).toEqual(["wheelchair", "truck", "truck"]);
});
