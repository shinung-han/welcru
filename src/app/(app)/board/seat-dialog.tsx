"use client";

import { ArrowLeftRight, ChevronRight, GitCompareArrows, Megaphone, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Modal } from "@/components/modal";
import { SectionTitle } from "@/components/section-title";
import { candidatesFor } from "@/domain/compare";
import { formatDay } from "@/domain/dates";
import { placeName, wantText } from "@/domain/department";
import { fitsFor } from "@/domain/fits";
import { nextStep } from "@/domain/next-step";
import { seatAt } from "@/domain/seats";
import type { Applicant, Workplace } from "@/domain/types";
import { useWorkplace } from "@/state/store";

/** 배치판의 빈자리를 누르면 그 자리에 맞는 지원자와, 그 자리를 희망한 직원을 보여 준다. */
export function SeatDialog({ shift, dept, onClose }: { shift: string; dept?: string; onClose: () => void }) {
  const w = useWorkplace();
  const open = w.departments.filter((d) => (!dept || d.id === dept) && (seatAt(w, { dept: d.id, shift })?.gap ?? 0) > 0);
  const [picked, setPicked] = useState(open[0]?.id ?? "");
  const cur = open.find((d) => d.id === picked) ?? open[0];
  if (!cur) return null;
  const at = { dept: cur.id, shift };
  const gap = seatAt(w, at)!.gap;
  const { people, staff, held } = fitsFor(w, at);
  const rivals = candidatesFor(w, at).length;
  const label = (id: string, name: string) => `${name} ${seatAt(w, { dept: id, shift })!.gap}`;
  return (
    <Modal title={`${placeName(w, cur.id, shift)} 빈자리는 ${gap}명입니다`} wide onClose={onClose}>
      {open.length > 1 && <ChoiceGroup label="부서" options={open.map((d) => label(d.id, d.name))} value={[label(cur.id, cur.name)]} onPick={(l) => setPicked(open.find((d) => label(d.id, d.name) === l)!.id)} />}
      {held > 0 && <p className="text-label text-signal">이 중 {held}명 자리는 진행 중인 자리 조정으로 잡아 두었습니다.</p>}
      <section>
        <SectionTitle as="h3" icon={Users} className="pb-1">바로 배치할 수 있는 지원자 {people.length}명</SectionTitle>
        {people.length
          ? <><p className="pb-2 text-label text-sub">채용이 많이 진행된 사람부터 나옵니다. 점수나 추천 순서가 아닙니다.</p><ul>{people.map((a) => <Row key={a.id} a={a} w={w} />)}</ul></>
          : <p className="pb-2 text-sub">지금 이 자리에 바로 맞는 지원자가 없습니다.</p>}
      </section>
      {rivals > 1 && <div><ButtonLink tone="secondary" icon={GitCompareArrows} href={`/compare?dept=${cur.id}&shift=${shift}`}>면접 본 {rivals}명 비교</ButtonLink></div>}
      {staff.length > 0 && (
        <section>
          <SectionTitle as="h3" icon={ArrowLeftRight} className="pb-1">이 자리로 옮기고 싶어 하는 직원 {staff.length}명</SectionTitle>
          <ul>
            {staff.map((p) => (
              <li key={p.id}>
                <Link href={`/staff/${p.id}`} className="group flex min-h-14 items-center gap-3 border-b border-line py-2 hover:bg-hover">
                  <span className="min-w-0 flex-1"><strong className="font-semibold">{p.name}</strong><span className="pl-2 text-label text-sub">지금 {placeName(w, p.dept, p.shift)}</span></span>
                  <span className="text-label text-sub">{formatDay(p.wish!.saidOn)}에 말함</span>
                  <ChevronRight aria-hidden className="size-4 text-control transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {people.length < gap && <div><ButtonLink tone="secondary" icon={Megaphone} href="/postings/new">공고 초안</ButtonLink></div>}
    </Modal>
  );
}

function Row({ a, w }: { a: Applicant; w: Workplace }) {
  const step = nextStep(a, w);
  const start = a.answers?.canStartOn;
  return (
    <li>
      <Link href={`/people/${a.id}`} className="group flex min-h-16 items-center gap-3 border-b border-line py-2.5 hover:bg-hover">
        <span className="min-w-0 flex-1">
          <strong className="font-semibold">{a.name}</strong>
          <span className="block text-label text-sub">{[wantText(w, a), a.answers?.weekend && `주말 ${a.answers.weekend}`, start && (start <= w.today ? "바로 시작" : `${formatDay(start)}부터`)].filter(Boolean).join(", ")}</span>
        </span>
        <span className={`text-right text-label ${step.signal ? "text-signal" : "text-sub"}`}>{step.text}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-control transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}
