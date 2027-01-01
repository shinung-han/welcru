import type { Department } from "./types";

/** 부서에 고를 수 있는 아이콘. 그림은 src/components/dept-icon.tsx에 있다. 순서는 고르는 창에 보이는 순서다. */
export const DEPT_ICONS = {
  wheelchair: "휠체어", bed: "침대", ambulance: "구급차", flask: "검사", microscope: "현미경", scan: "영상 촬영",
  pill: "약", syringe: "주사", stethoscope: "청진기", heart: "심장", baby: "신생아", headset: "콜센터",
  package: "물류", truck: "배송", shirt: "세탁물", brush: "청소", utensils: "식당", wrench: "시설",
  shield: "보안", car: "주차", clipboard: "사무", door: "안내", users: "사람", building: "건물",
} as const;
export type DeptIconId = keyof typeof DEPT_ICONS;

/** 고르지 않았을 때 이름을 보고 정하는 아이콘. 위에서부터 먼저 맞는 것을 쓴다. */
const GUESS: [RegExp, DeptIconId][] = [
  [/환자|이송/, "wheelchair"], [/영상|방사선|촬영/, "scan"], [/검사|진단|검체/, "flask"], [/약/, "pill"], [/콜|상담|전화/, "headset"], [/응급/, "ambulance"], [/병동|입원/, "bed"],
  [/세탁|린넨/, "shirt"], [/청소|미화|환경/, "brush"], [/식당|급식|영양|조리/, "utensils"], [/시설|설비|관리/, "wrench"], [/보안|경비/, "shield"], [/주차/, "car"],
  [/물류|물품|자재|창고/, "package"], [/배송|운반/, "truck"], [/행정|사무|총무/, "clipboard"], [/안내|접수/, "door"],
];
export const deptIconOf = (d: Pick<Department, "name" | "icon">): DeptIconId =>
  (d.icon && Object.hasOwn(DEPT_ICONS, d.icon) ? (d.icon as DeptIconId) : GUESS.find(([re]) => re.test(d.name))?.[1]) ?? "building";
