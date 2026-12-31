import { expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { EXAMPLE_REPLY } from "@/data/example-reply";
import { acceptReply, EMPTY_REPLY, readReply } from "./read-reply";

const read = (t: string) => readReply(t, saesol.shifts, "2027-01-14");

it("번호를 붙인 답장을 질문별로 나눈다", () => {
  expect(read(EXAMPLE_REPLY)).toEqual({ shifts: ["D", "A"], cannotReach: [], weekend: "격주", canStartOn: "2027-01-25", experience: "1년 미만", keepConsent: true });
  expect(read("1. E만 되고 N은 어려워요 2. 평일만 3. 네 4. 바로요 5. 처음이에요 6. 아니요")).toEqual({ shifts: ["E"], cannotReach: [], weekend: "평일만", canStartOn: "2027-01-14", experience: "처음", keepConsent: false });
  expect(read("1) D, A 2) 매주 3) D는 어려워요 4) 2/1 5) 2년")).toMatchObject({ cannotReach: ["D"], canStartOn: "2027-02-01", experience: "1년 이상", keepConsent: null });
});

it("분명하지 않은 답은 비워 사람이 고르게 한다", () => {
  expect(read("안녕하세요 연락 감사합니다")).toEqual(EMPTY_REPLY);
  expect(read("D 가능하고 주말도 가능해요")).toMatchObject({ shifts: ["D"], weekend: null, cannotReach: null });
});

it("AI가 없는 시간대나 날짜를 만들면 받지 않는다", () => {
  expect(acceptReply({ ...EMPTY_REPLY, shifts: ["D", "Z"], cannotReach: ["A"], canStartOn: "2027-02-31" }, saesol.shifts, "2027-01-14"))
    .toEqual({ ...EMPTY_REPLY, shifts: ["D"], cannotReach: [] });
});
