import { describe, expect, it } from "vitest";
import { draftOf, removeDept, renameDept, type SettingsDraft } from "@/domain/settings-draft";
import { saesol } from "@/data/saesol";
import { advanceTo } from "@/data/story";
import { matchApplicant, swapDraft } from "@/domain/matching";
import { record, toggleEntry } from "@/domain/history";
import { countDay, countSeats, planOf } from "@/domain/seats";
import { pastMoves, plannedMove } from "@/domain/transfer";
import type { Workplace } from "@/domain/types";
import { accept, answerMove, approveSwap, askToMove, cancelTransfer, editStaff, applySettings, setLeaving, setStartDate, setTransfer } from "./actions";

const of = (w: Workplace, name: string) => w.staff.find((p) => p.name === name)!;
const gap = (w: Workplace, dept: string, shift: string) => countSeats(w, {}, dept).find((s) => s.shift.id === shift)!.gap;
const have = (w: Workplace, dept: string, shift: string, on: string) => countDay(w, w.shifts.find((s) => s.id === shift)!, on, dept).have;
/** 이송 D에서 빈자리가 있는 약제부 A로 */
const p = saesol.staff.find((x) => x.dept === "dept-1" && x.shift === "D" && !x.lastDay && !x.wish && !x.transfers && x.weekend === "없음")!;
const info = { on: "2027-01-20", to: { dept: "dept-3", shift: "A" }, why: "회사 조치", note: "면담 뒤 옮김" } as const;

describe("부서 이동", () => {
  const w = setTransfer(p.id, info)(saesol);
  it("예정이면 두 부서의 빈자리에 바로 반영하고, 근무표는 이동일부터 바뀐다", () => {
    expect([gap(saesol, "dept-1", "D"), gap(saesol, "dept-3", "A")]).toEqual([2, 1]);
    expect([gap(w, "dept-1", "D"), gap(w, "dept-3", "A")]).toEqual([3, 0]);
    expect(of(w, p.name)).toMatchObject({ dept: "dept-1", shift: "D" });
    for (const [on, move] of [["2027-01-19", 0], ["2027-01-20", 1]] as const) {
      expect(have(w, "dept-1", "D", on)).toBe(have(saesol, "dept-1", "D", on) - move);
      expect(have(w, "dept-3", "A", on)).toBe(have(saesol, "dept-3", "A", on) + move);
    }
  });
  it("이동일이 지나면 부서가 바뀌고 이력이 남으며, 전날의 근무표는 전 부서로 남는다", () => {
    const x = advanceTo("2027-01-22")(w);
    expect(of(x, p.name)).toMatchObject({ dept: "dept-3", shift: "A" });
    expect(pastMoves(of(x, p.name))).toMatchObject([{ fromName: "이송 D", toName: "약제부 A", why: "회사 조치" }]);
    expect(have(x, "dept-1", "D", "2027-01-19")).toBe(have(saesol, "dept-1", "D", "2027-01-19"));
    const feb = advanceTo("2027-02-08")(setTransfer(p.id, { ...info, on: "2027-02-10" })(saesol));
    expect(feb.roster.cells[p.id].slice(8, 10)).toEqual([{ shift: "D" }, { shift: "A" }]);
  });
  it("취소하거나 되돌리면 처음과 같다", () => {
    const back = cancelTransfer(p.id)(w);
    expect(back.roster.cells).toEqual(saesol.roster.cells);
    expect(countSeats(back)).toEqual(countSeats(saesol));
    const past = { ...info, on: "2027-01-11" };
    const saved = record(saesol, setTransfer(p.id, past)(saesol), { at: "2027-01-14 10:00", who: "권이안 부소장", kind: "배치", text: "이동" }, false);
    expect(of(saved, p.name).dept).toBe("dept-3");
    expect(of(toggleEntry(saved, saved.log[0].id), p.name)).toEqual(p);
  });
  it("옮기기 전에 그만두면 이동도 거두고, 부서를 지우면 옮긴 부서로 간다", () => {
    const change = (fn: (d: SettingsDraft) => SettingsDraft) => applySettings(fn(draftOf(w)))(w);
    const left = setLeaving(p.id, "2027-01-18", "")(w);
    expect(plannedMove(of(left, p.name))).toBeUndefined();
    expect(plannedMove(of(change(removeDept("dept-3", "dept-2")), p.name))!.to.dept).toBe("dept-2");
    expect(plannedMove(of(change(removeDept("dept-3", "dept-1")), p.name))!.to).toEqual({ dept: "dept-1", shift: "A" });
    expect(plannedMove(of(change(renameDept("dept-3", "약무")), p.name))!.toName).toBe("약무 A");
  });
});

describe("다른 부서 희망", () => {
  // E만 되는 지원자와 맞출 수 있도록, 이송 E에서 약제부 A를 희망하는 사람만 남긴다.
  const a = saesol.applicants.find((x) => x.name === "윤가온")!;
  const e = saesol.staff.find((x) => x.dept === "dept-1" && x.shift === "E" && !x.wish)!;
  const none = { ...saesol, staff: saesol.staff.map((x) => ({ ...x, wish: undefined })) };
  const w = editStaff(e.id, { ...e, wish: { dept: "dept-3", shift: "A", saidOn: "2027-01-14" } })(none);
  it("희망한 사람만 부서를 넘어 제안한다", () => {
    expect(matchApplicant(a, none).status).toBe("맞는 자리 없음");
    const m = matchApplicant(a, w);
    expect(m).toMatchObject({ status: "자리 조정 필요", swaps: [{ from: "E", to: "A", toDept: "dept-3" }] });
    expect(matchApplicant(a, setTransfer(e.id, info)(w)).status).not.toBe("자리 조정 필요");
  });
  it("함께 옮기면 이력에 남고, 발령을 미루면 원래 부서로 돌아간다", () => {
    const m = matchApplicant(a, w);
    if (m.status !== "자리 조정 필요") throw new Error(m.status);
    const asked = askToMove({ applicantId: a.id, ...swapDraft(m.swaps[0]) })(w);
    const c = asked.swaps[0];
    const plan = planOf([c]);
    expect(countSeats(w, plan, "dept-3").find((s) => s.shift.id === "A")!.gap).toBe(0);
    const ok = accept(a.id, { shift: "E", startsOn: "2027-01-20", reason: "" }, { at: "2027-01-14 10:00", who: "" })(approveSwap(c.id)(answerMove(c.id, "동의")(asked)));
    expect([gap(ok, "dept-3", "A"), gap(ok, "dept-1", "E")]).toEqual([0, 0]);
    const started = setStartDate(`hire-${a.id}`, "2027-01-14")(ok);
    expect(of(started, e.name)).toMatchObject({ dept: "dept-3", shift: "A", transfers: [{ fromName: "이송 E", toName: "약제부 A", done: true }] });
    expect(of(setStartDate(`hire-${a.id}`, "2027-01-25")(started), e.name)).toMatchObject({ dept: "dept-1", shift: "E", transfers: [{ on: "2027-01-25", toName: "약제부 A", done: false }] });
  });
});
