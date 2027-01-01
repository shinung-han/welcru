import { addDays, addMonths, daysBetween, daysInMonth, isWeekend, weekdayOf } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { nextWorkday } from "@/domain/interview";
import { writeMessage } from "@/domain/messages";
import { KEEP_MONTHS } from "@/domain/privacy";
import { draftReport, factsOf } from "@/domain/report";
import {
  REVIEW_ITEMS, type Answers, type Applicant, type Department, type DeptId, type Hire, type LogEntry, type Message, type Need, type PastRecord, type Posting, type Place, type Report, type Review,
  type Roster, type RosterCell, type Shift, type Staff, type Transfer, type Workplace,
} from "@/domain/types";
import { makeNames } from "./names";

/**
 * 가상 사업장 "새솔누리병원 운영지원팀". 이름은 2026-12-31에 검색해 같은 이름의 병원이 나오지 않는 것을 확인했다. 사람, 숫자, 시각은 모두 지어낸 것이며
 * 실제 근무처의 자료를 쓰지 않는다. 이야기에 나오는 사람만 직접 적고 나머지는 채운다.
 */
export const DEFAULT_DEPARTMENTS: Department[] = [
  { id: "dept-1", name: "이송" }, { id: "dept-2", name: "진단검사" }, { id: "dept-3", name: "약제부" }, { id: "dept-4", name: "중앙콜" },
];
const [MOVE, LAB, PHARM, CALL] = DEFAULT_DEPARTMENTS.map((d) => d.id);
/** 부서별 [평일, 주말] 정원. 이송, 진단검사, 약제부, 중앙콜 순서이며 모두 지어낸 수다. null은 그 부서가 쓰지 않는 시간대다. */
const needs = (...list: ([number, number] | null)[]): Record<DeptId, Need> =>
  Object.fromEntries(DEFAULT_DEPARTMENTS.flatMap((d, i) => { const n = list[i]; return n ? [[d.id, { weekday: n[0], weekend: n[1] }]] : []; }));
const shifts: Shift[] = [
  { id: "D", name: "D", start: "06:00", end: "15:00", weekdayNeed: 40, weekendNeed: 10, needs: needs([22, 6], [8, 2], [6, 1], [4, 1]), hours: { [LAB]: { start: "07:00", end: "16:00" } } },
  { id: "A", name: "A", start: "09:00", end: "18:00", weekdayNeed: 16, weekendNeed: 3, needs: needs([6, 2], [4, 1], [4, 0], [2, 0]), hours: { [PHARM]: { start: "08:00", end: "17:00" } } },
  { id: "B", name: "B", start: "10:00", end: "19:00", weekdayNeed: 4, weekendNeed: 1, needs: needs([4, 1], null, null, null) },
  { id: "E", name: "E", start: "14:00", end: "23:00", weekdayNeed: 25, weekendNeed: 6, needs: needs([14, 4], [4, 1], [3, 0], [4, 1]) },
  { id: "N", name: "N", start: "23:00", end: "08:00", weekdayNeed: 15, weekendNeed: 4, needs: needs([10, 2], [2, 1], [1, 0], [2, 1]) },
];

/** 오늘(1월 14일) 소속 인원. 모두 96명 */
const STAFF_COUNT = { D: 38, A: 19, E: 25, N: 14 };
type Known = keyof typeof STAFF_COUNT;

/**
 * 주말에 일하는 사람 수. 고정은 매주 하루, 격주는 2주에 하루만 일해서
 * 누구나 일주일에 하루는 쉰다. 주말 하루 인원은 고정/2 + 격주/4.
 */
const WEEKEND_COUNT: Record<Known, { 고정: number; 격주: number }> = {
  D: { 고정: 12, 격주: 16 },
  A: { 고정: 4, 격주: 8 },
  E: { 고정: 8, 격주: 8 },
  N: { 고정: 4, 격주: 4 },
};

/**
 * 시간대와 주말 근무마다 앞에서부터 어느 부서에 몇 명인지. 고정은 2명, 격주는 4명씩 묶어야 토요일과 일요일 인원이 같다.
 * 빈자리는 D 이송 2와 진단검사 1, A 약제부 1, N 이송 1과 중앙콜 1이 된다.
 */
const DEPT_BLOCKS: Record<Known, Record<Staff["weekend"], [DeptId, number][]>> = {
  D: { 고정: [[MOVE, 8], [LAB, 2], [PHARM, 2]], 격주: [[MOVE, 8], [LAB, 4], [CALL, 4]], 없음: [[LAB, 2], [MOVE, 4], [PHARM, 4]] },
  A: { 고정: [[MOVE, 2], [LAB, 2]], 격주: [[MOVE, 8]], 없음: [[PHARM, 3], [CALL, 2], [LAB, 2]] },
  E: { 고정: [[MOVE, 6], [LAB, 2]], 격주: [[MOVE, 4], [CALL, 4]], 없음: [[MOVE, 4], [LAB, 2], [PHARM, 3]] },
  N: { 고정: [[MOVE, 2], [LAB, 2]], 격주: [[MOVE, 4]], 없음: [[MOVE, 4], [PHARM, 1], [CALL, 1]] },
};

const phoneOf = (n: number) => `010-0000-${String(n).padStart(4, "0")}`;
const knownStaff: (Pick<Staff, "name" | "weekend" | "wish" | "lastDay" | "leftReason"> & { shift: Known })[] = [
  { name: "백시온", shift: "D", weekend: "없음", lastDay: "2027-01-22", leftReason: "이사로 출근이 멀어짐" },
  { name: "남도현", shift: "D", weekend: "격주", lastDay: "2027-01-31", leftReason: "다른 일을 하기로 함" },
  { name: "여은재", shift: "D", weekend: "격주" },
  { name: "선우람", shift: "D", weekend: "고정" },
  { name: "도지오", shift: "D", weekend: "없음" },
  { name: "민아람", shift: "A", weekend: "격주" },
  { name: "채소울", shift: "A", weekend: "없음" },
  { name: "길하담", shift: "A", weekend: "격주" },
  { name: "반유리", shift: "A", weekend: "고정" },
  { name: "원서호", shift: "A", weekend: "없음" },
  { name: "한이든", shift: "E", weekend: "격주", wish: { shift: "D", saidOn: "2026-12-10" } },
  { name: "지안서", shift: "E", weekend: "고정", wish: { shift: "D", saidOn: "2026-12-22" } },
  { name: "공새롬", shift: "E", weekend: "격주" },
  { name: "나윤슬", shift: "E", weekend: "없음" },
  { name: "편도율", shift: "E", weekend: "고정" },
  { name: "유하진", shift: "N", weekend: "고정", lastDay: "2027-01-29", leftReason: "학교에 다시 다님" },
  { name: "마루한", shift: "N", weekend: "격주" },
  { name: "연해솔", shift: "N", weekend: "고정" },
  { name: "탁시우", shift: "N", weekend: "격주" },
  { name: "봉가람", shift: "N", weekend: "고정" },
];

const answer = (shifts: Known[], rest: Partial<Answers> = {}): Answers => ({
  shifts,
  cannotReach: [],
  weekend: "격주",
  canStartOn: "2027-02-01",
  experience: "처음",
  ...rest,
});

type ApplicantSeed = Pick<Applicant, "name" | "answers" | "interview" | "review" | "outcome" | "trail" | "keepConsent" | "dept"> & {
  note?: string;
  past?: Omit<PastRecord, "id" | "name" | "phone" | "keepUntil">;
};

const DEPUTY = "권이안 부소장";
/** 면접에 와서 메모와 점수를 남긴 사람. 점수는 [고객 응대, 업무 이해, 근무 조건, 약속과 시간, 비슷한 경험] 순서다. */
function met(on: string, at: string, memo: string, scores: (number | null)[], whys: string[]): Pick<ApplicantSeed, "interview" | "review" | "trail"> {
  return {
    interview: { on, at, reply: "참석", attended: true },
    review: {
      memo, by: DEPUTY, on,
      scores: Object.fromEntries(REVIEW_ITEMS.map((k, i) => [k, { score: scores[i], why: whys[i] }])) as Review["scores"],
    },
    trail: [
      { at: `${on} ${at === "10:00" ? "10:35" : "15:10"}`, who: DEPUTY, text: "면접 메모 작성" },
      { at: `${on} ${at}`, who: DEPUTY, text: "면접에 참석함" },
      { at: "2027-01-07 13:20", who: DEPUTY, text: "문자로 받은 답을 적음" },
    ],
  };
}
const soon = (on: string, at: string, reply: "보내기 전" | "기다림" | "참석"): Pick<ApplicantSeed, "interview"> => ({ interview: { on, at, reply } });

const NOTES = ["경력 없음", "매장 근무 1년", "경력 미기재", "물류센터 6개월", "성실히 일하겠습니다"];

const knownApplicants: ApplicantSeed[] = [
  // E만 가능해 근무자가 옮겨야 자리가 생기는 사람
  { name: "윤가온", answers: answer(["E"], { canStartOn: "2027-01-22" }), keepConsent: true, ...met("2027-01-13", "10:00",
    "매장에서 마감 근무를 1년 했다고 함. 늦은 시간에 오는 손님 불만을 끝까지 들었다고 함. E 근무만 가능하고 주말은 격주로 가능. 지각한 적은 거의 없다고 함.",
    [4, 3, 4, 4, 3], ["늦은 시간에 오는 손님 불만을 끝까지 들었다고 함", "하는 일을 설명한 뒤 이해함", "E 근무만 가능하고 주말은 격주로 가능", "지각한 적은 거의 없다고 함", "매장에서 마감 근무를 1년 했다고 함"]) },
  // 바로 배치할 수 있는 사람
  { name: "류새봄", answers: answer(["D"], { weekend: "평일만", experience: "1년 미만" }), note: "안내 데스크 8개월", past: { appliedOn: "2026-08-10", result: "보류", reason: "당시 D에 빈자리가 없었음" }, keepConsent: true, ...met("2027-01-11", "10:00",
    "안내 데스크 8개월 했다고 함. 불만 고객 응대한 일을 순서대로 잘 설명함. 안내와 물품 정리의 차이를 알고 있음. D 근무 계속 가능하고 주말은 어렵다고 함.",
    [4, 4, 4, null, 3], ["불만 고객 응대한 일을 순서대로 잘 설명함", "안내와 물품 정리의 차이를 알고 있음", "D 근무 계속 가능하고 주말은 어렵다고 함", "", "안내 데스크 8개월 했다고 함"]) },
  { name: "임도담", answers: answer(["D", "A"], { weekend: "매주", canStartOn: "2027-01-14", experience: "1년 이상" }), keepConsent: true, ...met("2027-01-12", "10:00",
    "물류센터에서 1년 일했다고 함. 상대가 화난 이유를 먼저 물었다고 함. 구역 이동이 많다는 설명을 다시 확인함. D와 A, 주말 모두 가능. 1년 동안 지각 2번이라고 말함.",
    [4, 3, 5, 4, 3], ["상대가 화난 이유를 먼저 물었다고 함", "구역 이동이 많다는 설명을 다시 확인함", "D와 A, 주말 모두 가능", "1년 동안 지각 2번이라고 말함", "물류센터에서 1년 일했다고 함"]) },
  { name: "민서우", answers: answer(["D"], { weekend: "매주", experience: "1년 미만" }), note: "매장 근무 3개월", keepConsent: true, ...met("2027-01-13", "14:00",
    "질문에 짧게 답했지만 요점은 맞음. 주말까지 모두 가능. 늦을 때 미리 전화한다고 답함. 매장 근무 3개월.",
    [3, 3, 5, 4, 2], ["손님 질문에 짧게 답했지만 요점은 맞음", "하는 일을 설명한 뒤 이해함", "주말까지 모두 가능", "늦을 때 미리 전화한다고 답함", "매장 근무 3개월"]) },
  { name: "표다람", answers: answer(["D"], { canStartOn: "2027-02-14", experience: "1년 이상" }), note: "시설 안내 1년", keepConsent: false, ...met("2027-01-13", "14:30",
    "상황을 묻자 규정대로 안내했다고 함. 하는 일을 정확히 알고 옴. 격주로 가능하고 시작은 2월 중순. 급한 일로 빠진 적이 있고 당일에 알림. 시설 안내 1년.",
    [3, 4, 3, 3, 4], ["상황을 묻자 규정대로 안내했다고 함", "하는 일을 정확히 알고 옴", "격주로 가능하고 시작은 2월 중순", "급한 일로 빠진 적이 있고 당일에 알림", "시설 안내 1년"]) },
  // 조건은 맞지만 면접 시간을 정하지 못한 사람
  { name: "고은솔", answers: answer(["D"]) },
  { name: "주하늬", answers: answer(["D", "A"], { weekend: "매주" }) },
  { name: "문하람", answers: answer(["A"], { weekend: "평일만" }), ...soon("2027-01-18", "10:00", "보내기 전") },
  { name: "노다온", answers: answer(["N"], { weekend: "매주" }), note: "편의점 야간 1년", past: { appliedOn: "2026-11-16", result: "보류", reason: "N 두 자리가 먼저 채워졌음" }, keepConsent: true, ...soon("2027-01-15", "11:00", "보내기 전") },
  { name: "하늘찬", answers: answer(["D"], { experience: "1년 이상" }), note: "시설 안내 1년", keepConsent: true, ...soon("2027-01-15", "10:00", "참석") },
  { name: "강여름", answers: answer(["A"]), keepConsent: true, ...soon("2027-01-15", "10:30", "참석") },
  { name: "오세람", answers: answer(["A"]), keepConsent: false, ...soon("2027-01-15", "14:00", "기다림") },
  { name: "정마루", answers: answer(["D"]), keepConsent: true, ...soon("2027-01-15", "14:30", "참석") },
  { name: "백이레", answers: answer(["D"]), keepConsent: false, interview: { on: "2027-01-18", at: "14:30", reply: "참석", movedFrom: "2027-01-15 13:00" } },
  // 확인할 답이 남은 사람
  { name: "서라온", answers: answer(["D"], { weekend: "매주", canStartOn: null }) },
  { name: "차은결", answers: answer(["N"], { weekend: null }) },
  // 답이 없는 사람
  { name: "배이솔", answers: null },
  // 시작일이 늦어 이번 자리에는 맞지 않는 사람
  { name: "하도윤", answers: answer(["E"], { weekend: "평일만", canStartOn: "2027-03-02" }) },
];

/** 이야기에 나오지 않는 지원자 32명 */
const otherAnswers: (Answers | null)[] = [
  ...Array.from({ length: 3 }, () => answer(["E"])),
  // D를 골랐지만 06시까지 올 수 없는 사람
  answer(["D"], { cannotReach: ["D"] }),
  ...Array.from({ length: 7 }, () => answer(["D"])),
  ...Array.from({ length: 4 }, () => answer(["D", "A"], { weekend: "매주" })),
  ...Array.from({ length: 3 }, () => answer(["A", "E"], { weekend: "평일만" })),
  ...Array.from({ length: 3 }, () => answer(["N"], { weekend: "매주", experience: "1년 미만" })),
  ...Array.from({ length: 11 }, () => null),
];

function buildStaff(names: string[]): Staff[] {
  const pool = names.values();
  const others = (Object.keys(STAFF_COUNT) as Known[]).flatMap((shift) => {
    const known = knownStaff.filter((p) => p.shift === shift);
    const left = (kind: "고정" | "격주") =>
      WEEKEND_COUNT[shift][kind] - known.filter((p) => p.weekend === kind).length;
    const fixed = left("고정");
    const biweekly = left("격주");
    return Array.from({ length: STAFF_COUNT[shift] - known.length }, (_, i) => ({
      name: pool.next().value!,
      shift,
      weekend: i < fixed ? ("고정" as const) : i < fixed + biweekly ? ("격주" as const) : ("없음" as const),
    }));
  });
  const seen = new Map<string, number>();
  return [...knownStaff, ...others].map((p, i) => {
    const key = `${p.shift} ${p.weekend}`;
    let nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    const dept = DEPT_BLOCKS[p.shift][p.weekend].find(([, n]) => (nth -= n) < 0)![0];
    // 입사일은 2019년 3월부터 고르게 흩어 놓는다.
    const joinedOn = p.name === "민아람" ? "2026-12-21" : nextWorkday(addDays("2019-03-03", (i * 1013) % 2750));
    return { id: `staff-${i + 1}`, ...p, dept, phone: phoneOf(i + 301), joinedOn, ...historyOf(p.name, { dept, shift: p.shift }) };
  });
}

/** 전에 부서를 옮긴 직원 */
const MOVED: Record<string, Pick<Transfer, "on" | "from" | "why" | "note">> = {
  강가람: { on: "2024-05-13", from: { dept: CALL, shift: "E" }, why: "본인 요청", note: "집안 사정으로 낮 근무를 요청함" },
  권지음: { on: "2025-09-01", from: { dept: MOVE, shift: "D" }, why: "회사 조치", note: "안내 관련 민원이 있어 면담 뒤 옮김" },
};
const historyOf = (name: string, to: Place): Pick<Staff, "transfers"> => {
  const m = MOVED[name];
  return m ? { transfers: [{ ...m, id: "transfer-1", to, fromName: `${deptName(DEFAULT_DEPARTMENTS, m.from.dept)} ${m.from.shift}`, toName: `${deptName(DEFAULT_DEPARTMENTS, to.dept)} ${to.shift}`, done: true }] } : {};
};

/** 이미 퇴사한 직원 */
const former: Staff[] = ([
  ["석다온", LAB, "D", "2021-05-10", "2026-08-31", "이사로 출근이 멀어짐"],
  ["국새힘", MOVE, "N", "2023-02-06", "2026-10-30", "밤 근무가 힘들다고 함"],
  ["모아라", MOVE, "D", "2020-09-14", "2026-07-24", "가족을 돌보게 됨"],
  ["빈가을", PHARM, "A", "2024-04-01", "2026-12-31", "다른 일을 하기로 함"],
] as const).map(([name, dept, shift, joinedOn, lastDay, leftReason], i) => ({
  id: `staff-${97 + i}`, name, dept, shift, weekend: "없음", phone: phoneOf(397 + i), joinedOn, lastDay, leftReason,
}));

/** 평일은 고정 시간대, 주말은 고정과 격주를 토·일에 고르게 나눈 한 달 근무표 */
export function buildRoster(staff: Staff[], month: string): Roster {
  const cells: Roster["cells"] = {};
  const seen = new Map<string, number>();
  for (const p of staff) {
    // 그달이 되기 전에 퇴사한 사람은 근무표에 넣지 않는다.
    if (p.lastDay && p.lastDay < `${month}-01`) continue;
    const key = `${p.shift} ${p.weekend}`;
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    const day = nth % 2 === 0 ? "토" : "일";
    const group = Math.floor(nth / 2) % 2;
    cells[p.id] = Array.from({ length: daysInMonth(month) }, (_, i): RosterCell => {
      const date = addDays(`${month}-01`, i);
      if (p.lastDay && date > p.lastDay) return { off: true };
      if (!isWeekend(date)) return { shift: p.shift };
      const works = weekdayOf(date) === day &&
        (p.weekend === "고정" || (p.weekend === "격주" && (daysBetween("2026-12-27", date) / 7 | 0) % 2 === group));
      return works ? { shift: p.shift } : { off: true };
    });
  }
  // 엑셀에 두 시간대가 함께 적혀 읽지 못한 칸
  const confusing = staff.find((p) => p.name === "지안서");
  if (confusing && month === "2027-01") cells[confusing.id][8] = { unread: "E/N" };
  return { month, cells };
}

const postings: Posting[] = [
  {
    id: "posting-3", name: "1월 운영지원 모집", postedOn: "2027-01-04",
    seats: [{ dept: MOVE, shift: "D", count: 2 }, { dept: LAB, shift: "D", count: 1 }, { dept: PHARM, shift: "A", count: 1 }, { dept: MOVE, shift: "N", count: 1 }, { dept: CALL, shift: "N", count: 1 }],
  },
  {
    id: "posting-2", name: "11월 야간 모집", postedOn: "2026-11-09", closedOn: "2026-11-30",
    seats: [{ dept: MOVE, shift: "N", count: 2 }], result: { applied: 41, confirmed: 29, hired: 2 },
  },
  {
    id: "posting-1", name: "8월 주간 모집", postedOn: "2026-08-03", closedOn: "2026-08-28",
    seats: [{ dept: MOVE, shift: "D", count: 2 }, { dept: LAB, shift: "A", count: 1 }], result: { applied: 46, confirmed: 33, hired: 3 },
  },
];

/** 이번 주에 이미 끝난 면접. 네 명은 불합격으로 정했고 세 명은 오지 않았다. */
const notHired = (on: string, at: string, reason: string): Partial<ApplicantSeed> => ({
  ...met(on, at, reason, [2, 2, 3, 2, null], ["", "", "", "", ""]),
  outcome: { result: "불합격", reason, by: DEPUTY, on: "2027-01-13" },
});
const absent = (on: string, at: string): Partial<ApplicantSeed> => ({
  interview: { on, at, reply: "참석", attended: false },
  outcome: { result: "불참", reason: "면접에 오지 않음", by: DEPUTY, on },
});
const PAST_INTERVIEWS: Record<number, Partial<ApplicantSeed>> = {
  5: notHired("2027-01-11", "11:00", "하는 일이 생각과 다르다고 함"),
  15: notHired("2027-01-11", "14:00", "급여 조건이 맞지 않음"),
  6: absent("2027-01-11", "14:30"),
  13: notHired("2027-01-12", "11:00", "출근 시간을 지키기 어렵다고 함"),
  18: notHired("2027-01-12", "14:00", "야간 근무를 오래 하기 어렵다고 함"),
  12: absent("2027-01-12", "14:30"),
  19: absent("2027-01-13", "11:00"),
};

const KNOWN_DEPT: Record<string, DeptId> = {
  윤가온: MOVE, 류새봄: LAB, 임도담: MOVE, 민서우: MOVE, 표다람: LAB, 서라온: MOVE, 문하람: PHARM, 노다온: MOVE, 차은결: CALL,
  하늘찬: MOVE, 강여름: PHARM, 정마루: MOVE,
};
function buildApplicants(names: string[]): { applicants: Applicant[]; pastRecords: PastRecord[] } {
  const others: ApplicantSeed[] = otherAnswers.map((answers, i) => ({
    name: names[i],
    answers,
    ...PAST_INTERVIEWS[i],
    // 다시 온 지원자는 모두 4명이다.
    past: i === 4 ? { appliedOn: "2026-08-12", result: "지원 취소", reason: "다른 곳에 먼저 입사함" }
      : i === 11 ? { appliedOn: "2026-11-13", result: "보류", reason: "N 근무가 어렵다고 함" }
      : undefined,
  }));
  const seeds = [...knownApplicants, ...others];
  /** 지원 부서. 시간대에 빈자리가 있는 부서로 나누고, 몇 명은 부서를 정하지 않았다. */
  const deptFor = (a: ApplicantSeed, i: number): DeptId | undefined => {
    if (a.name in KNOWN_DEPT) return KNOWN_DEPT[a.name];
    if (!a.answers) return i % 3 === 0 ? undefined : [MOVE, LAB, PHARM, CALL][i % 4];
    const [first] = a.answers.shifts;
    if (i % 9 === 0) return undefined;
    if (first === "D") return i % 3 === 0 ? LAB : MOVE;
    return first === "N" ? (i % 2 ? MOVE : CALL) : first === "A" ? PHARM : MOVE;
  };
  return {
    applicants: seeds.map((a, i) => ({
      id: `applicant-${i + 1}`,
      postingId: "posting-3",
      name: a.name,
      phone: phoneOf(i + 101),
      dept: deptFor(a, i),
      note: a.note ?? NOTES[i % NOTES.length],
      answers: a.answers,
      pastId: a.past && `past-${i + 1}`,
      interview: a.interview,
      review: a.review,
      outcome: a.outcome,
      trail: a.trail,
      keepConsent: a.keepConsent,
    })),
    pastRecords: seeds.flatMap((a, i) =>
      a.past ? [{ id: `past-${i + 1}`, name: a.name, phone: phoneOf(i + 101), keepUntil: addMonths(a.past.appliedOn, KEEP_MONTHS), ...a.past }] : [],
    ),
  };
}

/** 지원자 추가 예시에 나오는 사람의 지난 기록 */
const examplePast: PastRecord[] = [
  { id: "past-a", name: "우새론", phone: "010-0000-0204", appliedOn: "2026-08-07", result: "보류", reason: "주말 근무 조건이 맞지 않았음", keepUntil: "2027-02-07", shifts: ["A"] },
  { id: "past-b", name: "선가온", phone: "010-0000-0299", appliedOn: "2026-11-12", result: "불합격", reason: "면접에 오지 않음", keepUntil: "2027-05-12" },
];

const hires: Hire[] = [
  { id: "hire-1", name: "구해솔", dept: MOVE, shift: "D", trainOn: "2027-01-11", startsOn: "2027-01-18", papers: ["등본", "사진", "통장사본"], talks: [], done: { "위치 교육": "2027-01-12", 서류: "2027-01-12", "고객사 등록": "2027-01-13" } },
];
/** 화면에 따로 나오는 이름. 새로 만드는 이름과 겹치지 않게 한다. */
const managers = ["권이안", "도하진", "우새론", "선가온", "표다온", "길나루", "소이든", "어진솔"];
const taken = [...knownStaff, ...knownApplicants, ...hires].map((p) => p.name).concat(managers);
const staffFill = 96 - knownStaff.length;
const generated = makeNames(staffFill + otherAnswers.length, taken);

/** 이송의 A에서 격주로 일하는 사람 중 마지막 네 명은 B에서 일한다. */
function withB(list: Staff[]): Staff[] {
  const b = new Set(list.filter((p) => p.dept === MOVE && p.shift === "A" && p.weekend === "격주").slice(-4).map((p) => p.id));
  return list.map((p) => (b.has(p.id) ? { ...p, shift: "B" } : p));
}
const staff = withB(buildStaff(generated.slice(0, staffFill)));

const { applicants, pastRecords } = buildApplicants(generated.slice(staffFill));

/** 지난달에 들어와 30일을 채우는 중인 근무자 */
const newcomer: Hire = {
  id: "hire-2", name: "민아람", dept: MOVE, shift: "A", trainOn: "2026-12-14", startsOn: "2026-12-21", staffId: staff.find((p) => p.name === "민아람")!.id, papers: ["등본", "사진", "통장사본"],
  done: { "위치 교육": "2026-12-15", 서류: "2026-12-15", "고객사 등록": "2026-12-16", "업무 교육": "2026-12-18", "사원증 발급": "2026-12-18", "교육비 신청": "2026-12-31", "결격사유 확인": "2026-12-18",
    "사원증 전달": "2026-12-21", "근로계약서 작성": "2026-12-21", "본사 등록": "2026-12-21", "7일째": "2026-12-28", "14일째": "2027-01-04" },
  talks: [
    { step: "7일째", on: "2026-12-28", plan: "계속", note: "지하 2층 창고 위치가 헷갈린다고 함" },
    { step: "14일째", on: "2027-01-04", plan: "계속", note: "이제 위치는 익숙하다고 함" },
  ],
};

/** 1월 8일부터 쌓인 변경 기록. 체험을 시작하기 전의 일이라 되돌릴 수 없다. */
const log: LogEntry[] = (
  [
    ["2027-01-13 17:20", DEPUTY, "지원자", "백이레 님이 답장한 대로 면접을 1월 18일로 옮김"],
    ["2027-01-13 16:02", DEPUTY, "문자", "면접 안내 4건을 보냄"],
    ["2027-01-13 15:40", DEPUTY, "결정", "면접을 본 4명을 불합격으로 정함"],
    ["2027-01-06 09:31", DEPUTY, "지원자", "캡처에서 지원자 6명을 추가"],
    ["2027-01-04 09:05", DEPUTY, "배치", "남도현 님의 퇴사 예정을 1월 31일로 등록"],
  ] as const
).map(([at, who, kind, text], i, all) => ({ id: `log-${all.length - i}`, at, who, kind, text, patches: [] }));

const base: Workplace = {
  name: "새솔누리병원 운영지원팀",
  today: "2027-01-14",
  startBy: "2027-02-14",
  departments: DEFAULT_DEPARTMENTS,
  payday: 10,
  shifts,
  staff: [...staff, ...former],
  hires: [...hires, newcomer],
  postings,
  applicants,
  pastRecords: [...pastRecords, ...examplePast],
  roster: buildRoster(staff, "2027-01"),
  swaps: [],
  interviewTimes: { times: ["10:00", "10:30", "11:00", "13:00", "14:00", "14:30"], closed: ["토", "일"].flatMap((d) => ["10:00", "10:30", "11:00", "13:00", "14:00", "14:30"].map((at) => `${d} ${at}`)), changes: {}, minutes: 30 },
  messages: [],
  reports: [],
  worklogs: [],
  aiReads: [],
  log,
};

/** 체험을 시작하기 전 두 주의 보고. 그때의 기록으로 되돌린 자료에서 실제 보고서와 같은 계산으로 만든다. */
const before: Workplace = { ...base, today: "2027-01-08", applicants: applicants.slice(0, 44).map((a, i) => ({ ...a, answers: i < 27 ? a.answers : null, interview: i < 9 ? a.interview && { on: a.interview.on, at: a.interview.at, reply: a.interview.reply } : undefined, review: undefined, outcome: undefined })) };
const earlier: Workplace = { ...base, today: "2027-01-01", postings: postings.slice(1), applicants: [], staff: base.staff.map((p) => (p.name === "남도현" ? { ...p, lastDay: undefined } : p)) };
const reportOf = (w: Workplace, savedAt: string, reports: Report[]): Report => ({ ...draftReport(w), savedAt, facts: factsOf({ ...w, reports }) });
const firstReport = reportOf(earlier, "2026-12-31 16:30", []);
export const pastReports: Report[] = [reportOf(before, "2027-01-08 16:40", [firstReport]), firstReport];

const seedMessages = ([["문하람", "면접 시간 제안"], ["노다온", "면접 안내"], ["배이솔", "답 부탁"]] as const).map(([name, kind], i): Message => {
  const a = applicants.find((x) => x.name === name)!;
  return { id: `message-${i + 1}`, kind, applicantId: a.id, name, text: writeMessage(kind, a, base), sentAt: null };
});

/** 어제 지원해 아직 묻지도 정하지도 않은 사람 */
const NEW_FACES = ["원미르", "장시내", "주잔디", "천하람", "허라온"];
/** 1월 5일에 근무 조건을 물었지만 아직 답장이 없는 사람 */
const askedMessages = applicants.filter((a) => !a.answers && !a.outcome && !NEW_FACES.includes(a.name)).map((a, i): Message => ({
  id: `message-${i + 4}`, kind: "답 부탁", applicantId: a.id, name: a.name, text: writeMessage("답 부탁", a, base), sentAt: "2027-01-05 10:00",
}));

export const saesol: Workplace = { ...base, reports: pastReports, messages: [...seedMessages, ...askedMessages] };
