"use client";

import { ChevronRight, Search, Table2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { smallLook } from "@/components/button";
import { FindStaff } from "@/components/find-staff";
import { PageTitle } from "@/components/page-title";
import { Roll } from "@/components/roll";
import { inputLook } from "@/components/text-field";
import { formatHours } from "@/domain/dates";
import { totalGap, type Seat } from "@/domain/seats";
import type { Department } from "@/domain/types";

type Props = {
  title: string; seats: Seat[]; byDept: { d: Department; seats: Seat[] }[]; all: number; dept?: string; filled: number; need: number;
  /** 부서마다 시각이 다른 곳을 알리는 글 */
  hours: string;
  /** 총원과 부서 정원이 맞지 않을 때의 안내 */
  warning: ReactNode; swap: ReactNode; onDept: (id: string) => void; onLook: (shift: string) => void;
};

/** 휴대폰의 배치판. 시간대를 한 줄씩 보이고, 빈자리가 있는 줄을 누르면 맞는 지원자가 나온다. */
export function BoardPhone({ title, seats, byDept, all, dept, filled, need, hours, warning, swap, onDept, onLook }: Props) {
  return (
    <>
      <PageTitle title={title} />
      <section aria-label="시간대별 배치" className="-mt-4 flex flex-col">
        <div className="flex items-center gap-3 pb-3.5">
          <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-pill bg-line"><span className="grow-x block h-full rounded-pill bg-ink" style={{ width: `${need ? Math.min(100, (filled / need) * 100) : 0}%` }} /></span>
          <span className="text-label text-sub"><strong className="text-ink">{filled}</strong> / {need}명</span>
        </div>
        <select aria-label="부서" value={dept ?? ""} onChange={(e) => onDept(e.target.value)} className={`${inputLook} w-full font-semibold`}>
          <option value="">모든 부서, 빈자리 {all}명</option>
          {byDept.map(({ d, seats: s }) => <option key={d.id} value={d.id}>{d.name}, 빈자리 {totalGap(s)}명</option>)}
        </select>
        <ul className="pt-1">
          {seats.map(({ shift, need: quota, filled: have, gap, over }) => {
            const split = dept ? "" : byDept.flatMap(({ d, seats: s }) => { const n = s.find((x) => x.shift.id === shift.id)?.gap; return n ? [`${d.name} ${n}`] : []; }).join(", ");
            const look = "flex min-h-[68px] w-full items-center gap-2.5 border-b border-line py-2 text-left leading-[1.45]";
            const inside = (
              <>
                <strong className="w-7 shrink-0 truncate text-[24px] font-bold">{shift.name}</strong>
                <span className="min-w-0 flex-1"><span className="block text-label font-medium">{formatHours(shift)}</span>{split && <span className="block text-note text-sub">{split}</span>}</span>
                {gap > 0 && gap <= 3 && <span aria-hidden className="hidden gap-1 min-[380px]:flex">{Array.from({ length: gap }, (_, n) => <span key={n} className="size-[18px] rounded-pill border-[1.5px] border-dashed border-signal" />)}</span>}
                <span className="shrink-0 text-right">
                  <span className={`block text-label font-semibold ${gap || over ? "text-signal" : "text-sub"}`}>{gap ? <>빈자리 <Roll value={gap} />명</> : over ? `${over}명 초과` : "빈자리 없음"}</span>
                  {gap > 0 && over > 0 && <span className="block text-note text-signal">{over}명 초과</span>}
                  <span className="block text-note text-sub">{have} / {quota}명</span>
                </span>
                <ChevronRight aria-hidden className={`size-[18px] shrink-0 text-control ${gap ? "" : "invisible"}`} />
              </>
            );
            return <li key={shift.id}>{gap ? <button type="button" aria-haspopup="dialog" onClick={() => onLook(shift.id)} className={`${look} row-hover`}>{inside}</button> : <div className={look}>{inside}</div>}</li>;
          })}
        </ul>
        {hours && <p className="pt-3 text-note text-sub">{hours.split(/(?<=[:,]) /).map((x) => <span key={x} className="inline-block pr-1">{x}</span>)}</p>}
      </section>
      {warning && <div className="text-label">{warning}</div>}
      {swap}
      <div className="grid grid-cols-2 gap-2">
        <Link href="/roster" className={smallLook}><Table2 aria-hidden className="size-[18px]" />근무표</Link>
        <FindStaff className={smallLook}><Search aria-hidden className="size-[18px]" />근무자 찾기</FindStaff>
      </div>
    </>
  );
}
