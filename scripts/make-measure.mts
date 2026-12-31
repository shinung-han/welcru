/**
 * 효과 측정 자료를 만든다. 같은 가상 데이터를 예전 방식(엑셀, 문자, 메모)으로 풀어 놓은 파일과,
 * 참가자 5명의 시간을 적는 기록지다. 정답은 화면과 같은 계산 코드로 구한다.
 * 실행: npx tsx scripts/make-measure.mts <저장할 폴더>
 */
import { mkdirSync } from "node:fs";
import writeExcel from "write-excel-file/node";
import { EXAMPLE_PASTE } from "../src/data/example-import";
import { saesol as w } from "../src/data/saesol";
import { formatDay } from "../src/domain/dates";
import { matchApplicant, unclearItems } from "../src/domain/matching";
import { funnelOf } from "../src/domain/report";
import { countSeats } from "../src/domain/seats";
import type { Applicant } from "../src/domain/types";

const out = process.argv[2];
if (!out) throw new Error("저장할 폴더를 적어 주세요.");
mkdirSync(out, { recursive: true });

type Value = string | number | { formula: string };
const look = (head: boolean) => ({
  wrap: true, alignVertical: "top" as const,
  ...(head ? { fontWeight: "bold" as const, backgroundColor: "#F4F4F6" } : {}),
});
function cell(value: Value, head = false) {
  if (typeof value === "object") return { value: value.formula, type: "Formula" as const, ...look(head) };
  if (typeof value === "number") return { value, type: Number, ...look(head) };
  return { value, type: String, ...look(head) };
}
const sheet = (name: string, widths: number[], head: string[], rows: Value[][]) => ({
  sheet: name,
  columns: widths.map((width) => ({ width })),
  data: [head.map((v) => cell(v, true)), ...rows.map((r) => r.map((v) => cell(v)))],
});

/** 번호 뒷자리로 섞는다. 이야기에 나오는 사람이 맨 위에 모이면 예전 방식이 실제보다 쉬워진다. */
const mixed = (a: Applicant) => [...a.phone.slice(-2)].reverse().join("");
const applicants = [...w.applicants].sort((a, b) => mixed(a).localeCompare(mixed(b)));

/** 지원자가 문자로 보낸 것처럼 풀어 쓴 답. 확인이 덜 된 답은 빠진 채로 둔다. */
function reply(a: Applicant): string {
  const x = a.answers;
  if (!x) return "(답 없음)";
  const parts = [`${x.shifts.join(", ")} 가능합니다`];
  if (x.weekend) parts.push({ 매주: "주말도 매주 됩니다", 격주: "주말은 격주로 됩니다", 평일만: "주말은 어렵습니다" }[x.weekend]);
  if (x.canStartOn) parts.push(`${formatDay(x.canStartOn)}부터 할 수 있습니다`);
  if (x.cannotReach.length) parts.push(`${x.cannotReach.join(", ")}는 그 시간까지 가기 어렵습니다`);
  return parts.join(". ");
}
function meeting(a: Applicant): string {
  const i = a.interview;
  if (!i) return "";
  const waiting = { 참석: "온다고 함", 기다림: "안내함, 답 없음", "보내기 전": "안내 문자 아직 안 보냄" }[i.reply];
  const state = i.attended === undefined ? waiting : i.attended ? "참석" : "오지 않음";
  return `${formatDay(i.on)} ${i.at}, ${state}`;
}

await writeExcel([
  sheet("근무자", [10, 10, 10, 28], ["이름", "시간대", "주말", "비고"], w.staff.filter((p) => !p.lastDay || p.lastDay >= w.today).map((p) => [
    p.name, p.shift, p.weekend,
    p.lastDay ? `${formatDay(p.lastDay)}까지 근무` : p.wish ? `${p.wish.shift}로 옮기고 싶다고 함` : "",
  ])),
  sheet("정원", [12, 16, 12, 34], ["시간대", "시간", "평일 정원", "입사 예정"], w.shifts.map((s) => [
    s.name, `${s.start}~${s.end}`, s.weekdayNeed,
    w.hires.filter((h) => !h.staffId && h.shift === s.id).map((h) => `${h.name}, ${formatDay(h.startsOn!)}`).join(", "),
  ])),
  sheet("지원자", [10, 18, 24, 60, 32], ["이름", "연락처", "지원서", "질문에 답한 문자", "면접"], applicants.map((a) => [a.name, a.phone, a.note, reply(a), meeting(a)])),
  sheet("지난 지원자", [10, 18, 14, 10, 40], ["이름", "연락처", "지원한 날", "결과", "메모"], w.pastRecords.map((p) => [p.name, p.phone, p.appliedOn, p.result, p.reason])),
]).toFile(`${out}/1-예전-방식-자료.xlsx`);

const swap = w.applicants
  .map((a) => ({ a, m: matchApplicant(a, w) }))
  .flatMap(({ a, m }) => (m.status === "자리 조정 필요" ? [{ name: a.name, staff: m.swaps.map((s) => s.staff.name) }] : []))[0];
const calls = w.applicants.filter((a) => !a.outcome && unclearItems(a).length);
const noReply = w.applicants.filter((a) => a.interview?.on === "2027-01-15" && a.interview.reply !== "참석");
const names = (list: { name: string }[]) => list.map((x) => x.name).join(", ");

const TASKS: [question: string, answer: string][] = [
  ["평일 정원, 퇴사 예정, 입사 예정을 모두 반영하면 시간대별로 몇 명이 부족한가요?", countSeats(w).map((s) => `${s.shift.name} ${s.gap}`).join(", ")],
  [`${swap.name} 님은 E만 가능합니다. 이 사람을 배치하려면 누구에게 무엇을 물어봐야 하나요?`, `${swap.staff.join(", ")} 가운데 한 명에게 D로 옮길 수 있는지`],
  ["지금 지원자 가운데 전에도 지원한 사람을 모두 찾아 주세요.", names(w.applicants.filter((a) => a.pastId))],
  ["질문에 답했지만 빠진 답이 있어 전화해야 하는 사람과 물어볼 것을 적어 주세요.", calls.map((a) => `${a.name}(${unclearItems(a).join(", ")})`).join(", ")],
  ["1월 15일 면접에 온다는 답을 아직 못 받은 사람을 모두 찾아 주세요.", names(noReply)],
  ["소장에게 보고할 수를 적어 주세요: 지원, 조건 확인, 면접 약속, 면접 참석", funnelOf(w).slice(0, 4).map((f) => `${f.label} ${f.count}`).join(", ")],
  ["새로 받은 글의 지원자를 명단에 추가하고, 다시 확인할 사람을 적어 주세요.", "진행자가 확인: 이름과 연락처가 원래 글과 같은지, 겹치는 사람과 잘린 번호를 찾았는지"],
];

const PEOPLE = [1, 2, 3, 4, 5];
// 한 사람이 같은 과제를 두 번 하면 답을 이미 알게 된다. 과제마다 한 방식만 쓰고, 방식은 번갈아 맡긴다.
const plan: Value[][] = PEOPLE.flatMap((p) =>
  TASKS.map((_, t) => [`참가자 ${p}`, t + 1, (p + t) % 2 ? "예전 방식" : "Welcru", "", "", ""]));
const end = plan.length + 1;
const mean = (col: string, t: number, how: string) => ({
  formula: `IFERROR(ROUND(AVERAGEIFS(기록!$${col}$2:$${col}$${end},기록!$B$2:$B$${end},${t},기록!$C$2:$C$${end},"${how}"),1),"")`,
});

await writeExcel([
  sheet("과제", [8, 70], ["번호", "참가자에게 읽어 줄 말"], TASKS.map(([q], i) => [i + 1, q])),
  sheet("기록", [12, 8, 14, 12, 12, 40], ["참가자", "과제", "방식", "걸린 초", "틀린 개수", "막힌 곳, 한 말"], plan),
  sheet("결과", [8, 18, 18, 18, 18], ["과제", "예전 방식, 초", "Welcru, 초", "예전 방식, 틀림", "Welcru, 틀림"],
    TASKS.map((_, i) => [i + 1, mean("D", i + 1, "예전 방식"), mean("D", i + 1, "Welcru"), mean("E", i + 1, "예전 방식"), mean("E", i + 1, "Welcru")])),
  sheet("정답(진행자만)", [8, 80], ["번호", "정답"], TASKS.map(([, a], i) => [i + 1, a])),
  sheet("7번에 쓸 글", [90], ["아래 글을 참가자에게 주세요"], EXAMPLE_PASTE.split("\n").map((l) => [l])),
]).toFile(`${out}/2-기록지.xlsx`);
console.log(TASKS.map(([q, a]) => `${q}\n  ${a}`).join("\n"));
