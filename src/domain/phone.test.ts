import { expect, it } from "vitest";
import { saesol } from "@/data/saesol";
import { isMadeUp } from "./made-up-phone";
import { forPhone, tasksOf } from "./today";

it("가상 인물의 번호는 모두 알아보고 실제 번호는 막지 않는다", () => {
  const phones = [...saesol.applicants, ...saesol.staff].flatMap((p) => (p.phone ? [p.phone] : []));
  expect(phones.length).toBeGreaterThan(50);
  expect(phones.filter((p) => !isMadeUp(p))).toEqual([]);
  expect(isMadeUp("010-2345-6789")).toBe(false);
  expect(isMadeUp("01023450000")).toBe(false);
});

it("휴대폰에서는 전화와 문자가 앞에 오고, 빠지는 일이 없다", () => {
  const tasks = tasksOf(saesol, "부소장");
  const { now, onPc } = forPhone(tasks);
  expect(now[0].group).toBe("전화할 사람");
  expect(onPc.map((t) => t.group)).toContain("자리 조정");
  expect([...now, ...onPc].map((t) => t.id).toSorted()).toEqual(tasks.map((t) => t.id).toSorted());
});
