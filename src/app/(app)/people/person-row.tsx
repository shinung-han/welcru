"use client";

import { CalendarClock, Clock, X } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import { ActButton } from "@/components/act-button";
import { Button } from "@/components/button";
import { formatDay } from "@/domain/dates";
import { deptName } from "@/domain/department";
import { nextStep, type Mode } from "@/domain/next-step";
import { shiftNames } from "@/domain/shift-name";
import type { statusOf } from "@/domain/today";
import type { Applicant, Workplace } from "@/domain/types";

type Props = {
  a: Applicant; status: ReturnType<typeof statusOf>; w: Workplace;
  on: boolean; can: boolean; onPick: (id: string) => void; onAct: (id: string, mode: Mode) => void;
};

/** 지원자 목록의 한 줄. 넘겨받은 값이 그대로면 다시 그리지 않는다. */
export const PersonRow = memo(function PersonRow({ a, status, w, on, can, onPick, onAct }: Props) {
  const next = nextStep(a, w);
  const small = "min-h-11 px-4 text-label";
  const act = (mode: Mode) => onAct(a.id, mode);
  const proposing = next.action && "mode" in next.action && next.action.mode === "면접";
  const facts = a.erased ? [] : !a.answers ? [deptName(w.departments, a.dept), a.note || "적은 내용 없음"] : [
    deptName(w.departments, a.dept),
    shiftNames(w.shifts, a.answers.shifts),
    a.answers.weekend ? `주말 ${a.answers.weekend}` : "주말 확인 필요",
    a.answers.canStartOn ? (a.answers.canStartOn <= w.today ? "바로 시작" : `${formatDay(a.answers.canStartOn)}부터`) : "시작일 확인 필요",
  ];
  return (
    <li className={`grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b border-line py-3 row-hover lg:grid-cols-[28px_minmax(0,1fr)_auto] xl:grid-cols-[28px_76px_116px_minmax(0,1.1fr)_minmax(0,1fr)_356px] xl:gap-x-4 xl:py-2 ${on ? "before:opacity-100" : ""}`}>
      {can ? <input type="checkbox" aria-label={`${a.name} 님 선택`} checked={on} onChange={() => onPick(a.id)} /> : <span />}
      <Link href={`/people/${a.id}`} className="flex min-h-11 items-center gap-2 font-semibold hover:underline">{a.name}<span className="text-label font-normal text-sub xl:hidden">{status}</span></Link>
      <span className="hidden text-label xl:block">{status}{a.pastId && <span className="block text-note text-sub">전에도 지원함</span>}</span>
      <span className="col-start-2 text-label text-sub xl:col-start-auto">{facts.join(", ")}</span>
      <span className={`col-start-2 text-label xl:col-start-auto ${next.signal ? "text-signal" : ""}`}>{next.text}</span>
      <span className="col-start-2 flex flex-wrap gap-1.5 lg:col-start-3 lg:row-span-3 lg:row-start-1 lg:justify-end xl:col-start-auto xl:row-span-1 xl:row-start-auto">
        {next.action && <ActButton action={next.action} tone={on ? "inverse" : "secondary"} onMode={act} className={small} />}
        {can && !a.interview && !a.later && !a.request && !proposing && <Button tone={on ? "inverse" : "secondary"} icon={CalendarClock} className={small} onClick={() => act("면접")}>면접 제안</Button>}
        {can && !a.request && (["보류", "불합격"] as const).map((m) => (
          <button key={m} type="button" aria-label={`${a.name} 님 ${m}`} onClick={() => act(m)} className="press flex min-h-11 items-center gap-1 rounded-pill border border-line bg-white px-3 text-label font-medium hover:border-ink">{m === "보류" ? <Clock aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}{m}</button>
        ))}
      </span>
    </li>
  );
});
