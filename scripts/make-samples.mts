/**
 * public/samples의 예시 파일을 만든다. 가상 데이터를 바꾼 뒤 다시 실행한다.
 * 실행: npx tsx scripts/make-samples.mts
 */
import { writeFileSync } from "node:fs";
import writeExcel from "write-excel-file/node";
import { EXAMPLE_CAPTURE } from "../src/data/example-import";
import { saesol } from "../src/data/saesol";
import { deptName } from "../src/domain/department";
import { workingStaff } from "../src/domain/staff";

const out = "public/samples";
const { roster } = saesol;
const staff = workingStaff(saesol);

const days = roster.cells[staff[0].id].map((_, i) => i + 1);
const rosterRows = [
  ["새솔누리병원 운영지원팀 2027년 1월 근무표 (가상)"],
  ["번호", "부서", "이름", ...days],
  ...staff.map((p, i) => [
    i + 1,
    deptName(saesol.departments, p.dept),
    p.name,
    ...roster.cells[p.id].map((c) => ("shift" in c ? c.shift : "unread" in c ? c.unread : "휴")),
  ]),
];
const cells = (rows: (string | number)[][]) =>
  rows.map((r) =>
    r.map((v) => (typeof v === "number" ? { value: v, type: Number } : { value: v, type: String })),
  );
await writeExcel(cells(rosterRows)).toFile(`${out}/roster-2027-01.xlsx`);

const applicantRows = [
  ["경력", "연락처", "성명", "지원일"],
  ...EXAMPLE_CAPTURE.map((p) => [p.note, p.phone, p.name, "2027-01-14"]),
];
await writeExcel(cells(applicantRows)).toFile(`${out}/applicants.xlsx`);

/** 캡처 이미지의 원본. 브라우저로 열어 760x780 크기로 찍은 것이 applicants.png다. */
writeFileSync(
  "/tmp/applicants.html",
  `<meta charset="utf-8"><style>body{margin:0;width:760px;height:780px;overflow:hidden;background:#f4f4f6;font:16px/1.5 "Pretendard Variable",sans-serif;color:#1d1d1f}
main{margin:36px 36px 0;background:#fff;border-radius:14px 14px 0 0;padding:26px 32px;height:800px}h1{font-size:20px;margin:0 0 10px}
div{border-top:1px solid #e6e6e9;padding:15px 0 16px}p{display:flex;justify-content:space-between;margin:3px 0 0;color:#5f5f66}</style>
<main><h1>지원자 6명</h1>${EXAMPLE_CAPTURE.map((p) => `<div><b>${p.name}</b><p><span>${p.note}</span><span>${p.phone}</span></p></div>`).join("")}</main>`,
);
