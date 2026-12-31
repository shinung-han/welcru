import type { ReadApplicant } from "@/domain/import-applicants";

/** 준비된 캡처(public/samples/applicants.png)를 읽은 결과. 예시는 AI를 부르지 않는다. */
export const EXAMPLE_CAPTURE: ReadApplicant[] = [
  { name: "표다온", phone: "010-0000-0201", note: "카페 근무 1년" },
  { name: "길나루", phone: "010-0000-0202", note: "경력 없음, 평일 희망" },
  { name: "소이든", phone: "010-0000-02", note: "경력 미기재" },
  { name: "우새론", phone: "010-0000-0204", note: "안내 데스크 6개월" },
  { name: "선가온", phone: "010-0000-0205", note: "물류센터 1년" },
  { name: "어진솔", phone: "010-0000-0206", note: "야간 가능" },
];

/** 채용 사이트의 지원자 화면을 통째로 복사한 모양의 예시 글 */
export const EXAMPLE_PASTE = `표다온  카페 근무 1년
010-0000-0201  여 24세
길나루  경력 없음
010-0000-0202  평일 희망
소이든  경력 미기재
010-0000-02..
우새론  안내 데스크 6개월
010-0000-0204
선가온  물류센터 1년
010-0000-0205
어진솔  야간 가능
010-0000-0206  남 1999년생`;
