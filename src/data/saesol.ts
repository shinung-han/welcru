import type { Answers, Applicant, Shift, ShiftId, Staff, Workplace } from "@/domain/types";
import { makeNames } from "./names";

/**
 * 가상 사업장 "새솔타워 시설운영". 사람, 숫자, 시각은 모두 지어낸 것이며
 * 실제 근무처의 자료를 쓰지 않는다. 이야기에 나오는 사람만 직접 적고 나머지는 채운다.
 */
const shifts: Shift[] = [
  { id: "D", start: "06:00", end: "15:00", weekdayNeed: 40, weekendNeed: 20 },
  { id: "A", start: "09:00", end: "18:00", weekdayNeed: 20, weekendNeed: 8 },
  { id: "E", start: "14:00", end: "23:00", weekdayNeed: 25, weekendNeed: 14 },
  { id: "N", start: "23:00", end: "08:00", weekdayNeed: 15, weekendNeed: 10 },
];

/** 오늘(1월 14일) 일하는 인원. 모두 96명 */
const STAFF_COUNT: Record<ShiftId, number> = { D: 38, A: 19, E: 25, N: 14 };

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

const answer = (shifts: ShiftId[], rest: Partial<Answers> = {}): Answers => ({
  shifts,
  cannotReach: [],
  weekend: "격주",
  canStartOn: "2027-02-01",
  experience: "처음",
  ...rest,
});

type ApplicantSeed = { name: string; answers: Answers | null; appliedBefore?: boolean };

const knownApplicants: ApplicantSeed[] = [
  // E만 가능해 근무자가 옮겨야 자리가 생기는 사람
  { name: "윤가온", answers: answer(["E"], { canStartOn: "2027-01-25" }) },
  // 바로 배치할 수 있는 사람
  { name: "류새봄", answers: answer(["D"], { weekend: "평일만", experience: "1년 미만" }), appliedBefore: true },
  { name: "임도담", answers: answer(["D", "A"], { weekend: "매주", canStartOn: "2027-01-14", experience: "1년 이상" }) },
  { name: "문하람", answers: answer(["A"], { weekend: "평일만" }) },
  { name: "노다온", answers: answer(["N"], { weekend: "매주" }), appliedBefore: true },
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
  const weekends: Staff["weekend"][] = ["격주", "고정", "없음"];
  const pool = names.values();
  const others = shifts.flatMap(({ id: shift }) => {
    const known = knownStaff.filter((p) => p.shift === shift).length;
    return Array.from({ length: STAFF_COUNT[shift] - known }, (_, i) => ({
      name: pool.next().value!,
      shift,
      weekend: weekends[i % 3],
    }));
  });
  return [...knownStaff, ...others].map((p, i) => ({ id: `staff-${i + 1}`, ...p }));
}

function buildApplicants(names: string[]): Applicant[] {
  const others: ApplicantSeed[] = otherAnswers.map((answers, i) => ({
    name: names[i],
    answers,
    // 다시 온 지원자는 모두 4명이다.
    appliedBefore: i === 4 || i === 14,
  }));
  return [...knownApplicants, ...others].map((a, i) => ({
    id: `applicant-${i + 1}`,
    name: a.name,
    // 실제로 쓰이지 않는 번호
    phone: `010-0000-${String(i + 1).padStart(4, "0")}`,
    answers: a.answers,
    appliedBefore: a.appliedBefore ?? false,
  }));
}

const hires = [{ id: "hire-1", name: "구해솔", shift: "D" as const, startsOn: "2027-01-18" }];
/** 화면에 따로 나오는 이름. 새로 만드는 이름과 겹치지 않게 한다. */
const managers = ["권이안", "도하진", "우새론"];
const taken = [...knownStaff, ...knownApplicants, ...hires].map((p) => p.name).concat(managers);
const staffFill = 96 - knownStaff.length;
const generated = makeNames(staffFill + otherAnswers.length, taken);

export const saesol: Workplace = {
  name: "새솔타워 시설운영",
  today: "2027-01-14",
  startBy: "2027-02-14",
  shifts,
  staff: buildStaff(generated.slice(0, staffFill)),
  hires,
  applicants: buildApplicants(generated.slice(staffFill)),
};
