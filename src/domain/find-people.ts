import { deptName, placeName } from "./department";
import { formatDay } from "./dates";
import { staffState } from "./staff";
import { statusOf } from "./today";
import type { Workplace } from "./types";

export type FoundPerson = { key: string; group: "직원" | "지원자" | "지난 지원자"; name: string; phone: string; about: string; href?: string };

/** 직원, 지원자, 지난 지원자를 이름이나 전화번호로 찾는다. 번호는 숫자 세 자리부터 본다. 직원이 된 지원자는 직원으로 한 번만 나온다. */
export function findPeople(w: Workplace, text: string): FoundPerson[] {
  const word = text.replace(/\s/g, "");
  const number = /^[\d+()-]+$/.test(word) ? word.replace(/\D/g, "") : "";
  if (!word || (number && number.length < 3)) return [];
  const hit = (p: { name: string; phone?: string }) => number ? Boolean(p.phone?.replace(/\D/g, "").includes(number)) : p.name.includes(word);
  const joined = new Set(w.hires.filter((h) => h.staffId).map((h) => h.applicantId));
  const linked = new Set(w.applicants.map((a) => a.pastId));
  const people: FoundPerson[] = [
    ...w.staff.filter(hit).map((p): FoundPerson => ({
      key: p.id, group: "직원", name: p.name, phone: p.phone ?? "", href: `/staff/${p.id}`,
      about: [placeName(w, p.dept, p.shift), staffState(p, w.today) === "재직" ? "" : staffState(p, w.today)].filter(Boolean).join(", "),
    })),
    ...w.applicants.filter((a) => !a.erased && !joined.has(a.id) && hit(a)).map((a): FoundPerson => ({
      key: a.id, group: "지원자", name: a.name, phone: a.phone, href: `/people/${a.id}`,
      about: [deptName(w.departments, a.dept), a.outcome?.result ?? statusOf(a, w)].join(", "),
    })),
    ...w.pastRecords.filter((r) => !linked.has(r.id) && hit(r)).map((r): FoundPerson => ({
      key: r.id, group: "지난 지원자", name: r.name, phone: r.phone, about: `${r.appliedOn.slice(0, 4)}년 ${formatDay(r.appliedOn)} 지원, ${r.result}`,
    })),
  ];
  const order = ["직원", "지원자", "지난 지원자"];
  return people.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name, "ko"));
}
