import { describe, expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { matchApplicant } from "@/domain/matching";
import { addApplicants, addPosting, answerMove, answerQuestions, approveSwap, askToMove } from "./actions";

const applicant = saesol.applicants.find((a) => a.name === "윤가온")!;
const staff = saesol.staff.find((p) => p.name === "한이든")!;
const asked = askToMove({ applicantId: applicant.id, staffId: staff.id, from: "E", to: "D" })(saesol);
const id = asked.swaps[0].id;

describe("자리 조정 진행", () => {
  it("본인이 동의하기 전에는 승인되지 않는다", () => {
    expect(approveSwap(id)(asked).swaps[0].status).toBe("묻는 중");
    expect(approveSwap(id)(answerMove(id, "동의")(asked)).swaps[0].status).toBe("승인");
  });

  it("거절하면 희망이 지워지고 다음 근무자를 제안한다. 답을 바꾸면 되살아난다", () => {
    const declined = answerMove(id, "거절")(asked);
    const m = matchApplicant(applicant, declined);
    expect(m.status === "자리 조정 필요" && m.swaps.map((s) => s.staff.name)).toEqual(["지안서"]);
    const again = answerMove(id, "동의")(declined);
    expect(again.staff.find((p) => p.id === staff.id)?.wish?.shift).toBe("D");
  });

  it("승인한 뒤에는 근무자의 답으로 상태가 바뀌지 않는다", () => {
    const approved = approveSwap(id)(answerMove(id, "동의")(asked));
    expect(answerMove(id, "거절")(approved)).toBe(approved);
  });

  it("지원자가 답을 바꾸면 진행 중인 조정을 지운다", () => {
    const next = answerQuestions(applicant.id, { ...applicant.answers!, shifts: ["N"] })(asked);
    expect(next.swaps).toEqual([]);
    expect(matchApplicant(next.applicants.find((a) => a.id === applicant.id)!, next))
      .toEqual({ status: "바로 배치 가능", shifts: ["N"] });
  });
});

it("추가한 지원자와 공고는 새 번호를 받는다", () => {
  const w = addApplicants([{ postingId: "posting-3", name: "표다온", phone: "010-0000-0201", note: "" }])(saesol);
  expect(w.applicants[0]).toMatchObject({ id: "applicant-51", answers: null });
  const p = addPosting([{ shift: "A", count: 1 }])(addPosting([{ shift: "D", count: 1 }])(saesol)).postings;
  expect(p.slice(0, 2).map((x) => [x.id, x.name])).toEqual([["posting-5", "1월 추가 모집 2"], ["posting-4", "1월 추가 모집"]]);
});
