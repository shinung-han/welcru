import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { fitsFor } from "@/domain/fits";
import { matchApplicant, overHires, pendingSwaps, swapDraft, swapsForHire } from "@/domain/matching";
import { planOf, seatAt, totalGap, countSeats, totalOver } from "@/domain/seats";
import { plannedMove } from "@/domain/transfer";
import { accept, answerMove, approveSwap, askToMove, cancelTransfer, setHirePlace, setOverOk, setStartDate, setSwapDate } from "./actions";

const by = { at: "2027-01-14 10:00", who: "" };
const a = saesol.applicants.find((x) => x.name === "윤가온")!;
const E = { dept: "dept-1", shift: "E" };
const D = { dept: "dept-1", shift: "D" };
const hired = accept(a.id, { ...E, startsOn: "2027-01-29", reason: "" }, by)(saesol);
const h = hired.hires.find((x) => x.applicantId === a.id)!;
const asked = (w = hired) => askToMove({ applicantId: a.id, ...swapDraft(swapsForHire(h, w)[0]) })(w);

describe("자리 없이 합격", () => {
  it("넘친 사람은 다른 자리의 빈자리를 메우지 않는다", () => {
    expect(seatAt(hired, E)!.over).toBe(1);
    expect(totalGap(countSeats(hired))).toBe(totalGap(countSeats(saesol)));
    expect(totalOver(countSeats(hired))).toBe(1);
    expect(overHires(hired)).toEqual([h]);
    expect(overHires(setOverOk(h.id, true)(hired))).toEqual([]);
  });
  it("정원을 넘긴 자리로는 다음 지원자의 자리 조정을 제안하지 않는다", () => {
    const next = saesol.applicants.find((x) => x.id !== a.id && x.dept === "dept-1" && matchApplicant(x, saesol).status === "자리 조정 필요" && x.answers?.shifts.join() === "E")!;
    expect(matchApplicant(next, setOverOk(h.id, true)(hired)).status).toBe("맞는 자리 없음");
  });
  it("동의를 받아 승인하면 발령일로 이동이 예약되고, 발령일을 따라 바뀐다", () => {
    const w0 = asked(); const c = w0.swaps[0];
    const w = approveSwap(c.id)(answerMove(c.id, "동의")(w0));
    const mover = (x: typeof w) => x.staff.find((p) => p.id === c.staffId)!;
    expect(plannedMove(mover(w))).toMatchObject({ on: "2027-01-29", to: D });
    expect(seatAt(w, E)!.over).toBe(0);
    expect(totalGap(countSeats(w))).toBe(totalGap(countSeats(saesol)) - 1);
    expect(plannedMove(mover(setStartDate(h.id, "2027-02-03")(w)))!.on).toBe("2027-02-03");
    const own = setSwapDate(c.id, "2027-01-22")(w);
    expect(plannedMove(mover(own))!.on).toBe("2027-01-22");
    expect(plannedMove(mover(setStartDate(h.id, "2027-02-03")(own)))!.on).toBe("2027-01-22");
    const off = cancelTransfer(c.staffId)(w);
    expect([plannedMove(mover(off)), seatAt(off, E)!.over]).toEqual([undefined, 1]);
  });
  it("발령 전에는 지원자의 시간대를 바꿔 맞출 수 있다", () => {
    const w = setHirePlace(h.id, D)(hired);
    expect([seatAt(w, E)!.over, totalGap(countSeats(w))]).toEqual([0, totalGap(countSeats(saesol)) - 1]);
  });
});

describe("빈자리에 맞는 지원자", () => {
  it("지원자 목록의 바로 배치 가능과 같은 사람만 나온다", () => {
    for (const d of saesol.departments) for (const s of saesol.shifts) {
      const at = { dept: d.id, shift: s.id };
      for (const p of fitsFor(saesol, at).people) {
        if (p.request) continue;
        const m = matchApplicant(p, saesol);
        expect(m.status).toBe("바로 배치 가능");
        expect(m.status === "바로 배치 가능" && m.shifts).toContain(s.id);
        expect([undefined, d.id]).toContain(p.dept);
      }
    }
    expect(fitsFor(saesol, D).people.length).toBeGreaterThan(0);
  });
  it("진행 중인 조정으로 잡아 둔 자리를 센다", () => {
    const w = asked();
    expect(fitsFor(w, D).held).toBe(seatAt(w, D)!.gap - seatAt(w, D, planOf(pendingSwaps(w), w.hires))!.gap);
  });
});
