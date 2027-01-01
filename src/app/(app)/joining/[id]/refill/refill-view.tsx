"use client";

import { FileText, History, Megaphone, MessageSquare } from "lucide-react";
import { Button, ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { daysBetween, formatDay } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { shiftName, shiftNames, shiftsWithHours } from "@/domain/shift-name";
import { askAgain } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";

export function RefillView({ id }: { id: string }) {
  const w = useWorkplace();
  const h = w.hires.find((x) => x.id === id);
  const back = { href: `/joining?who=${id}`, label: "입사와 30일" };
  if (!h?.left) return <PageTitle back={back} title="다시 채울 자리가 없습니다">그만둔 기록이 있는 사람의 자리만 여기서 채웁니다.</PageTitle>;
  const name = shiftName(w.shifts, h.shift);
  // 보관에 동의했고, 자리가 없어 보류한 사람. 같은 시간대가 가능했던 사람을 앞에 둔다.
  const past = w.pastRecords
    .filter((p) => p.result === "보류")
    .sort((a, b) => Number(b.shifts?.includes(h.shift) ?? false) - Number(a.shifts?.includes(h.shift) ?? false) || b.appliedOn.localeCompare(a.appliedOn))
    .filter((p, i, all) => all.findIndex((x) => x.phone === p.phone) === i);
  const asked = (pastId: string) => w.applicants.some((a) => a.pastId === pastId && !a.outcome);
  return (
    <>
      <PageTitle back={back} title={`${h.name} 님이 그만두어 ${deptName(w.departments, h.dept)} ${shiftsWithHours(w.shifts, [h.shift])}에 빈자리가 1명 생겼습니다`}>
        일을 시작한 지 {h.startsOn && daysBetween(h.startsOn, h.left.lastDay) + 1}일째였습니다. 공고를 새로 올리기 전에 지난 지원자부터 확인합니다.
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle icon={History}>먼저 연락해 볼 사람</SectionTitle>
          <p className="pb-2 text-label text-sub">자리가 없어 보류했고, 다시 연락해도 된다고 답한 지원자입니다. 상황이 바뀌었을 수 있어 조건부터 다시 묻습니다.</p>
          <ul className="rise">
            {past.map((p) => {
              const can = p.shifts?.includes(h.shift);
              const on = asked(p.id);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line py-3.5">
                  <strong className="w-16 font-semibold">{p.name}</strong>
                  <span className="min-w-0 flex-[1_1_220px]">{p.dept && `${deptName(w.departments, p.dept)}, `}{p.shifts ? `${shiftNames(w.shifts, p.shifts)} 가능` : "가능한 시간대 기록 없음"}<span className="block text-note text-sub">{can ? p.reason : `${name}도 가능한지는 확인이 필요합니다. ${p.reason}`}</span></span>
                  <Button tone={on || !can ? "secondary" : "primary"} icon={MessageSquare} disabled={on} onClick={() => updateWorkplace(askAgain(p.id, h.shift, h.dept), { kind: "지원자", text: `${p.name} 님에게 조건을 다시 묻는 문자를 준비함` })}>{on ? "문자 준비됨" : "문자 준비하기"}</Button>
                </li>
              );
            })}
          </ul>
          {!past.length && <p className="py-4 text-sub">보관에 동의한 보류 지원자가 없습니다.</p>}
          <div className="flex flex-wrap items-center gap-3 pt-6">
            {past.some((p) => asked(p.id)) && <ButtonLink icon={MessageSquare} href="/messages">문자 보내기</ButtonLink>}
            <ButtonLink tone="secondary" icon={Megaphone} href="/postings/new">새 공고</ButtonLink>
            <span className="text-label text-sub">맞는 사람이 없을 때 새로 모집합니다.</span>
          </div>
        </section>
        <section className="rounded-panel bg-fill px-7 py-6">
          <SectionTitle icon={FileText} className="pb-1">{h.name} 님의 기록</SectionTitle>
          <Facts items={[
            { label: "시작", value: h.startsOn ? formatDay(h.startsOn) : "" },
            { label: "마지막 근무", value: formatDay(h.left.lastDay) },
            ...h.talks.map((t) => ({ label: t.step, value: t.note })),
            { label: "이유", value: h.left.reason },
          ]} />
          <p className="pt-2 text-note text-sub">본인이 말한 이유만 적습니다. 다음 지원자에게 물을 때 참고합니다.</p>
        </section>
      </div>
    </>
  );
}
