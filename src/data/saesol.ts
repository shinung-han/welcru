import { addDays, daysInMonth, isWeekend, weekdayOf } from "@/domain/dates";
import type { Answers, Applicant, PastRecord, Posting, Roster, RosterCell, Shift, Staff, Workplace } from "@/domain/types";
import { makeNames } from "./names";

/**
 * 가상 사업장 "새솔타워 시설운영". 사람, 숫자, 시각은 모두 지어낸 것이며
 * 실제 근무처의 자료를 쓰지 않는다. 이야기에 나오는 사람만 직접 적고 나머지는 채운다.
 */
const shifts: Shift[] = [
  { id: "D", name: "D", start: "06:00", end: "15:00", weekdayNeed: 40, weekendNeed: 10 },
  { id: "A", name: "A", start: "09:00", end: "18:00", weekdayNeed: 20, weekendNeed: 4 },
  { id: "E", name: "E", start: "14:00", end: "23:00", weekdayNeed: 25, weekendNeed: 6 },
  { id: "N", name: "N", start: "23:00", end: "08:00", weekdayNeed: 15, weekendNeed: 4 },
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

const knownStaff: Omit<Staff, "id">[] = [
  { name: "백시온", shift: "D", weekend: "없음", lastDay: "2027-01-22" },
  { name: "남도현", shift: "D", weekend: "격주", lastDay: "2027-01-31" },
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
  { name: "유하진", shift: "N", weekend: "고정", lastDay: "2027-01-29" },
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

type ApplicantSeed = { name: string; answers: Answers | null; note?: string; past?: Omit<PastRecord, "id" | "name" | "phone"> };

const NOTES = ["경력 없음", "매장 근무 1년", "경력 미기재", "물류센터 6개월", "성실히 일하겠습니다"];

const knownApplicants: ApplicantSeed[] = [
  // E만 가능해 근무자가 옮겨야 자리가 생기는 사람
  { name: "윤가온", answers: answer(["E"], { canStartOn: "2027-01-25" }) },
  // 바로 배치할 수 있는 사람
  { name: "류새봄", answers: answer(["D"], { weekend: "평일만", experience: "1년 미만" }), note: "안내 데스크 8개월", past: { appliedOn: "2026-08-10", result: "보류", reason: "당시 D에 빈자리가 없었음" } },
  { name: "임도담", answers: answer(["D", "A"], { weekend: "매주", canStartOn: "2027-01-14", experience: "1년 이상" }) },
  { name: "문하람", answers: answer(["A"], { weekend: "평일만" }) },
  { name: "노다온", answers: answer(["N"], { weekend: "매주" }), note: "편의점 야간 1년", past: { appliedOn: "2026-11-16", result: "보류", reason: "N 두 자리가 먼저 채워졌음" } },
  { name: "하늘찬", answers: answer(["D"], { experience: "1년 이상" }) },
  { name: "강여름", answers: answer(["A"]) },
  { name: "오세람", answers: answer(["A"]) },
  { name: "정마루", answers: answer(["D"]) },
  { name: "백이레", answers: answer(["D"]) },
  // 확인할 답이 남은 사람
  { name: "서라온", answers: answer(["D"], { weekend: "매주", canStartOn: null }) },
  { name: "차은결", answers: answer(["N"], { weekend: null }) },
  // 답이 없는 사람
  { name: "배이솔", answers: null },
  // 시작일이 늦어 이번 자리에는 맞지 않는 사람
  { name: "하도윤", answers: answer(["E"], { weekend: "평일만", canStartOn: "2027-03-02" }) },
];

/** 이야기에 나오지 않는 지원자 36명 */
const otherAnswers: (Answers | null)[] = [
  ...Array.from({ length: 3 }, () => answer(["E"])),
  // D를 골랐지만 06시까지 올 수 없는 사람
  answer(["D"], { cannotReach: ["D"] }),
  ...Array.from({ length: 10 }, () => answer(["D"])),
  ...Array.from({ length: 5 }, () => answer(["D", "A"], { weekend: "매주" })),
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
  return [...knownStaff, ...others].map((p, i) => ({ id: `staff-${i + 1}`, ...p }));
}

/** 평일은 고정 시간대, 주말은 고정과 격주를 토·일에 고르게 나눈 1월 근무표 */
function buildRoster(staff: Staff[]): Roster {
  const month = "2027-01";
  const cells: Roster["cells"] = {};
  const seen = new Map<string, number>();
  for (const p of staff) {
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
        (p.weekend === "고정" || (p.weekend === "격주" && Math.floor((i + 5) / 7) % 2 === group));
      return works ? { shift: p.shift } : { off: true };
    });
  }
  // 엑셀에 두 시간대가 함께 적혀 읽지 못한 칸
  const confusing = staff.find((p) => p.name === "지안서");
  if (confusing) cells[confusing.id][8] = { unread: "E/N" };
  return { month, cells };
}

const phoneOf = (n: number) => `010-0000-${String(n).padStart(4, "0")}`;

const postings: Posting[] = [
  {
    id: "posting-3", name: "1월 운영지원 모집", postedOn: "2027-01-04",
    seats: [{ shift: "D", count: 3 }, { shift: "A", count: 1 }, { shift: "N", count: 2 }],
  },
  {
    id: "posting-2", name: "11월 야간 모집", postedOn: "2026-11-09", closedOn: "2026-11-30",
    seats: [{ shift: "N", count: 2 }], result: { applied: 41, confirmed: 29, hired: 2 },
  },
  {
    id: "posting-1", name: "8월 주간 모집", postedOn: "2026-08-03", closedOn: "2026-08-28",
    seats: [{ shift: "D", count: 2 }, { shift: "A", count: 1 }], result: { applied: 46, confirmed: 33, hired: 3 },
  },
];

function buildApplicants(names: string[]): { applicants: Applicant[]; pastRecords: PastRecord[] } {
  const others: ApplicantSeed[] = otherAnswers.map((answers, i) => ({
    name: names[i],
    answers,
    // 다시 온 지원자는 모두 4명이다.
    past: i === 4 ? { appliedOn: "2026-08-12", result: "지원 취소", reason: "다른 곳에 먼저 입사함" }
      : i === 14 ? { appliedOn: "2026-11-13", result: "보류", reason: "N 근무가 어렵다고 함" }
      : undefined,
  }));
  const seeds = [...knownApplicants, ...others];
  return {
    applicants: seeds.map((a, i) => ({
      id: `applicant-${i + 1}`,
      postingId: "posting-3",
      name: a.name,
      phone: phoneOf(i + 101),
      note: a.note ?? NOTES[i % NOTES.length],
      answers: a.answers,
      pastId: a.past && `past-${i + 1}`,
    })),
    pastRecords: seeds.flatMap((a, i) =>
      a.past ? [{ id: `past-${i + 1}`, name: a.name, phone: phoneOf(i + 101), ...a.past }] : [],
    ),
  };
}

/** 지원자 추가 예시에 나오는 사람의 지난 기록 */
const examplePast: PastRecord[] = [
  { id: "past-a", name: "우새론", phone: "010-0000-0204", appliedOn: "2026-08-07", result: "보류", reason: "주말 근무 조건이 맞지 않았음" },
  { id: "past-b", name: "선가온", phone: "010-0000-0299", appliedOn: "2026-11-12", result: "불합격", reason: "면접에 오지 않음" },
];

const hires = [{ id: "hire-1", name: "구해솔", shift: "D" as const, startsOn: "2027-01-18" }];
/** 화면에 따로 나오는 이름. 새로 만드는 이름과 겹치지 않게 한다. */
const managers = ["권이안", "도하진", "우새론", "선가온", "표다온", "길나루", "소이든", "어진솔"];
const taken = [...knownStaff, ...knownApplicants, ...hires].map((p) => p.name).concat(managers);
const staffFill = 96 - knownStaff.length;
const generated = makeNames(staffFill + otherAnswers.length, taken);

const staff = buildStaff(generated.slice(0, staffFill));

export const saesol: Workplace = {
  name: "새솔타워 시설운영",
  today: "2027-01-14",
  startBy: "2027-02-14",
  shifts,
  staff,
  hires,
  postings,
  ...withExamplePast(buildApplicants(generated.slice(staffFill))),
  roster: buildRoster(staff),
  swaps: [],
};

function withExamplePast({ applicants, pastRecords }: ReturnType<typeof buildApplicants>) {
  return { applicants, pastRecords: [...pastRecords, ...examplePast] };
}
