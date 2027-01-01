import { describe, expect, it } from "vitest";
import { EXAMPLE_CAPTURE, EXAMPLE_PASTE } from "@/data/example-import";
import { saesol } from "@/data/saesol";
import { checkImport, dropPersonal, parseApplicantRows, parsePastedApplicants } from "./import-applicants";
import { parseRosterRows, unreadCells } from "./import-roster";
import { findBias, writePosting } from "./posting-draft";

describe("지원자 읽기", () => {
  it("복사한 글에서 준비된 캡처와 같은 여섯 명을 찾는다", () => {
    const read = parsePastedApplicants(EXAMPLE_PASTE);
    expect(read.map((p) => p.name)).toEqual(EXAMPLE_CAPTURE.map((p) => p.name));
    expect(read[1]).toEqual(EXAMPLE_CAPTURE[1]);
    expect(read.map((p) => p.note).join()).not.toMatch(/24|1999|여|남/);
  });

  it("한 줄에 다 적힌 글도 읽는다", () => {
    expect(parsePastedApplicants("홍가나, 010-0000-0301, 매장 2년\n고다라 01000000302"))
      .toEqual([
        { name: "홍가나", phone: "010-0000-0301", note: "매장 2년" },
        { name: "고다라", phone: "010-0000-0302", note: "" },
      ]);
    expect(parsePastedApplicants("안녕하세요")).toEqual([]);
  });

  it("엑셀은 열 순서가 달라도 읽고 사라진 0을 되살린다", () => {
    expect(parseApplicantRows([["1월 지원자"], ["경력", "휴대폰", "나이", "성명"], ["매장 2년", 1000000303, 29, "홍가나"], [null, null, null, null]]))
      .toEqual([{ name: "홍가나", phone: "010-0000-0303", note: "매장 2년" }]);
  });

  it("나이와 성별을 지우되 다른 말은 남긴다", () => {
    expect(dropPersonal("여 24세, 카페 1년")).toBe("카페 1년");
    expect(dropPersonal("남대문 매장 근무 1년")).toBe("남대문 매장 근무 1년");
  });

  it("확인할 사람만 골라낸다", () => {
    const kinds = EXAMPLE_CAPTURE.map((p) => {
      const issue = checkImport(p, saesol.applicants, saesol.pastRecords);
      return issue?.kind === "지난 지원" ? (issue.samePhone ? "같은 번호" : "이름만") : (issue?.kind ?? null);
    });
    expect(kinds).toEqual([null, null, "번호 확인", "같은 번호", "이름만", null]);
    expect(checkImport(saesol.applicants[0], saesol.applicants, [])).toEqual({ kind: "이미 있음" });
  });
});

describe("근무표 읽기", () => {
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const row = (name: string, code: string) => ["운영", name, ...days.map(() => code)];

  it("평일에 많이 나온 시간대를 고정으로 보고, 모르는 글자는 확인으로 남긴다", () => {
    const mixed = row("한이든", "D");
    mixed[2 + 13] = "연차";
    mixed[2 + 14] = "D/N";
    const read = parseRosterRows([["2027년 1월"], ["팀", "이름", ...days], mixed, row("새사람", "n")], saesol);
    if ("error" in read) throw new Error(read.error);
    expect(read.staff.map((p) => [p.name, p.shift])).toEqual([["한이든", "D"], ["새사람", "N"]]);
    // 이미 D가 되었으니 D로 옮기고 싶다는 희망은 지운다.
    expect(read.staff[0].wish).toBeUndefined();
    expect(read.added).toEqual(["새사람"]);
    // 퇴사 예정인 세 사람은 파일에 없어도 그대로 둔다.
    expect(read.missing).toHaveLength(92);
    const cells = read.cells[read.staff[0].id];
    expect([cells[13], cells[14]]).toEqual([{ off: true }, { unread: "D/N" }]);
  });

  it("형식이 다르면 무엇이 문제인지 알려 준다", () => {
    expect(parseRosterRows([["가", "나"]], saesol)).toMatchObject({ error: expect.stringContaining("이름 열") });
    expect(parseRosterRows([["이름", 1, 2]], saesol)).toMatchObject({ error: expect.stringContaining("3일 열") });
    expect(parseRosterRows([["이름", ...days], ["한이든", ...days.map(() => "D")], ["한이든"]], saesol))
      .toMatchObject({ error: expect.stringContaining("두 줄") });
  });

  it("처음 근무표에는 읽지 못한 칸이 하나 있다", () => {
    expect(unreadCells(saesol).map((c) => [c.staff.name, c.day, c.raw])).toEqual([["지안서", 8, "E/N"]]);
  });
});

describe("공고 초안", () => {
  it("고른 시간대와 급여를 적고, 급여가 없으면 표시한다", () => {
    const N = saesol.shifts.find((s) => s.id === "N")!;
    const text = writePosting({ place: "새솔타워", seats: [{ shift: N, count: 2 }], weekend: "격주", pay: "" });
    expect(text).toContain("23시~다음 날 08시, 2명");
    expect(text).toContain("급여를 입력해 주세요");
    expect(findBias(text)).toEqual([]);
  });

  it("나이, 성별, 외모 조건만 찾는다", () => {
    expect(findBias("35세 이하만 지원 가능합니다. 남자 우대. 나이 무관, 친절한 분"))
      .toEqual(["35세 이하만 지원 가능합니다.", "남자 우대."]);
  });
});
