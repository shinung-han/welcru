import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { upgrade } from "@/data/upgrade";
import { matchApplicant } from "@/domain/matching";
import { payToApply, trainingPayday, dueOf } from "@/domain/onboarding";
import { record, toggleEntry } from "@/domain/history";
import { repair } from "@/domain/repair";
import { countSeats, openPlaces, totalGap } from "@/domain/seats";
import { listStaff, pageOf, staffState, workingStaff, type StaffQuery } from "@/domain/staff";
import type { Workplace } from "@/domain/types";
import { addDept, draftOf, removeDept } from "@/domain/settings-draft";
import { advanceTo } from "@/data/story";
import {
  addStaff, applyRoster, cancelLeaving, applySettings, editStaff, setApplicantDept, setLeaving,
} from "./actions";

const person = (w: Workplace, name: string) => w.staff.find((p) => p.name === name)!;
const sizes = (w: Workplace) => w.departments.map((d) => workingStaff(w).filter((p) => p.dept === d.id).length);
const total = (w: Workplace) => totalGap(countSeats(w));

describe("부서별 빈자리", () => {
  it("시간대 정원은 부서별 정원의 합이고, 빈자리 6명이 부서로 나뉜다", () => {
    for (const s of saesol.shifts) expect(Object.values(s.needs!).reduce((n, x) => n + x.weekday, 0)).toBe(s.weekdayNeed);
    expect(sizes(saesol)).toEqual([54, 18, 13, 11]);
    expect(openPlaces(saesol).map((p) => `${p.dept.name} ${p.shift.name} ${p.gap}`)).toEqual(["이송 D 2", "이송 N 1", "진단검사 D 1", "약제부 A 1", "중앙콜 N 1"]);
  });
  it("한 부서의 남는 사람은 다른 부서의 빈자리를 채우지 않는다", () => {
    const p = saesol.staff.find((x) => x.dept === "dept-3" && x.shift === "D")!;
    const w = editStaff(p.id, { ...p, dept: "dept-4" })(saesol);
    expect(total(w)).toBe(total(saesol) + 1);
  });
  it("지원 부서에 자리가 없으면 다른 부서 자리로 맞추지 않는다", () => {
    const a = saesol.applicants.find((x) => x.name === "류새봄")!;
    const w = setApplicantDept(a.id, "dept-3")(saesol);
    expect(matchApplicant(w.applicants.find((x) => x.id === a.id)!, w).status).toBe("맞는 자리 없음");
    const free = setApplicantDept(a.id, undefined)(saesol);
    expect(matchApplicant(free.applicants.find((x) => x.id === a.id)!, free).status).toBe("바로 배치 가능");
  });
  it("부서를 지우면 사람과 정원이 함께 옮겨지고 되돌릴 수 있다", () => {
    const next = applySettings(removeDept("dept-4", "dept-1")(draftOf(saesol)))(saesol);
    expect(sizes(next)).toEqual([65, 18, 13]);
    expect(next.shifts.map((s) => s.weekdayNeed)).toEqual([40, 16, 4, 25, 15]);
    expect(JSON.stringify(next.applicants)).not.toContain("dept-4");
    const w = record(saesol, next, { at: "2027-01-14 09:00", who: "", kind: "배치", text: "" }, false);
    const back = toggleEntry(w, w.log[0].id);
    expect([back.departments, back.staff, back.shifts, total(back)]).toEqual([saesol.departments, saesol.staff, saesol.shifts, 6]);
    expect(applySettings(addDept(" 원무 ")(draftOf(saesol), saesol))(saesol).departments.at(-1)).toEqual({ id: "dept-5", name: "원무" });
  });
});

describe("직원", () => {
  const q: StaffQuery = { state: "재직", text: "", dept: "", shift: "", sort: "이름순" };
  it("재직, 퇴사 예정, 퇴사로 나누고 찾고 넘겨 본다", () => {
    expect((["재직", "퇴사 예정", "퇴사"] as const).map((state) => listStaff(saesol, { ...q, state }).length)).toEqual([93, 3, 4]);
    expect(listStaff(saesol, { ...q, state: "모두", text: "0398" }).map((p) => p.name)).toEqual(["국새힘"]);
    expect(listStaff(saesol, { ...q, dept: "dept-4", shift: "N" })).toHaveLength(1);
    expect(listStaff(saesol, { ...q, sort: "최근 입사순" })[0].name).toBe("민아람");
    const all = listStaff(saesol, q);
    expect([pageOf(all, 1).items.length, pageOf(all, 5).items.length, pageOf(all, 9).page]).toEqual([20, 13, 5]);
  });
  it("퇴사 예정을 등록하면 빈자리가 되고, 거두면 돌아온다", () => {
    const p = person(saesol, "도지오");
    const w = setLeaving(p.id, "2027-01-20", "이사")(saesol);
    expect(staffState(person(w, "도지오"), w.today)).toBe("퇴사 예정");
    expect(total(w)).toBe(7);
    expect(staffState(person(w, "도지오"), "2027-01-21")).toBe("퇴사");
    expect(total(cancelLeaving(p.id)(w))).toBe(6);
    // 30일을 채우는 중인 사람은 입사 기록에도 함께 남는다.
    const aram = person(saesol, "민아람");
    expect(setLeaving(aram.id, "2027-01-20", "이사")(saesol).hires.find((h) => h.staffId === aram.id)?.left?.reason).toBe("이사");
  });
  it("시간대를 고치면 오늘부터의 근무표와 자리 조정도 바뀐다", () => {
    const p = person(saesol, "한이든");
    const w = editStaff(p.id, { ...p, shift: "D" })(saesol);
    expect(person(w, "한이든").wish).toBeUndefined();
    expect([w.roster.cells[p.id][12], w.roster.cells[p.id][13]]).toEqual([{ shift: "E" }, { shift: "D" }]);
  });
  it("직접 추가한 직원은 들어온 지 30일이 안 됐을 때만 30일 이야기를 챙긴다", () => {
    const info = { name: "가나다", dept: "dept-3", shift: "A", weekend: "없음", joinedOn: "2027-01-11" } as const;
    const w = addStaff(info)(saesol);
    expect([total(w), w.hires.length - saesol.hires.length]).toEqual([5, 1]);
    expect(addStaff({ ...info, joinedOn: "2026-01-12" })(saesol).hires).toHaveLength(saesol.hires.length);
  });
  it("근무표에 없는 사람은 고르지 않으면 재직으로 두고, 퇴사로 고른 사람만 옮긴다", () => {
    const keep = workingStaff(saesol).filter((p) => p.name !== "도지오");
    const cells = Object.fromEntries(keep.map((p) => [p.id, saesol.roster.cells[p.id]]));
    const id = person(saesol, "도지오").id;
    const same = applyRoster({ staff: keep, cells })(saesol);
    expect(staffState(person(same, "도지오"), same.today)).toBe("재직");
    expect(same.roster.cells[id]).toEqual(saesol.roster.cells[id]);
    expect(countSeats(same).map((s) => s.gap)).toEqual(countSeats(saesol).map((s) => s.gap));
    const w = applyRoster({ staff: keep, cells }, [id])(saesol);
    expect(w.staff).toHaveLength(saesol.staff.length);
    expect(staffState(person(w, "도지오"), w.today)).toBe("퇴사");
    expect(person(w, "석다온").leftReason).toBe("이사로 출근이 멀어짐");
  });
  it("발령된 지원자는 지원한 부서의 직원이 된다", () => {
    const w = advanceTo("2027-02-08")(saesol);
    expect(person(w, "문하람")).toMatchObject({ dept: "dept-3", shift: "A", joinedOn: "2027-02-08", phone: expect.stringMatching(/^010-0000-/) });
    expect(staffState(person(w, "서라온"), w.today)).toBe("퇴사");
    expect(staffState(person(w, "백시온"), w.today)).toBe("퇴사");
  });
});

it("교육비는 교육이 끝난 달 말일에 신청하고 다음 달 급여일에 들어온다", () => {
  const sol = saesol.hires[0];
  expect([dueOf(sol, "교육비 신청"), trainingPayday(sol, 10)]).toEqual(["2027-01-29", "2027-02-10"]);
  expect(payToApply(saesol)).toEqual([]);
  expect(payToApply(advanceTo("2027-01-29")(saesol)).map((h) => h.name).sort()).toEqual(["구해솔", "서라온", "윤가온"]);
  expect(payToApply(advanceTo("2027-02-08")(saesol))).toEqual([]);
});

describe("부서가 없던 때에 저장한 자료", () => {
  const strip = (w: Workplace): Workplace => {
    const text = JSON.stringify({ ...w, departments: undefined, payday: undefined, name: "새솔타워 시설운영", staff: workingStaff(w), shifts: w.shifts.map((s) => ({ ...s, needs: undefined })) });
    return JSON.parse(text.replace(/"dept":"[^"]*",?/g, "").replace(/,}/g, "}"));
  };
  it.each(["2027-01-14", "2027-01-22", "2027-01-29", "2027-02-08"])("%s 장면의 사람과 빈자리가 그대로다", (day) => {
    const now = advanceTo(day)(saesol);
    const w = repair(upgrade(strip(now)));
    expect(w.name).toBe(saesol.name);
    expect(sizes(w)).toEqual(sizes(now));
    expect(total(w)).toBe(total(now));
    expect(countSeats(w).map((s) => [s.need, s.filled])).toEqual(countSeats(now).map((s) => [s.need, s.filled]));
  });
  it("사용자가 바꾼 이름, 정원, 직접 넣은 시간대는 그대로 둔다", () => {
    const old = strip(saesol);
    const w = repair(upgrade({ ...old, name: "한빛 빌딩", shifts: [{ ...old.shifts[0], weekdayNeed: 43 }, ...old.shifts.slice(1), { id: "shift-1", name: "B2", start: "10:00", end: "19:00", weekdayNeed: 2, weekendNeed: 0 }] }));
    expect(w.name).toBe("한빛 빌딩");
    expect(w.shifts.map((s) => s.weekdayNeed)).toEqual([43, 16, 4, 25, 15, 2]);
    expect(upgrade(w)).toBe(w);
  });
  it("교육비를 지급했다는 옛 표시는 신청을 마친 것으로 본다", () => {
    const w = repair({ ...saesol, hires: saesol.hires.map((h, i) => (i ? h : { ...h, done: { "교육비 지급": "2027-01-15" } as typeof h.done })) });
    expect(w.hires[0].done).toEqual({ "교육비 신청": "2027-01-15" });
  });
});
