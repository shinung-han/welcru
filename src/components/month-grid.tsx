"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { monthCells } from "@/domain/calendar";
import { addMonths, formatDayFull } from "@/domain/dates";
import { holidayOf } from "@/domain/holidays";
import { bookedOn, dayOffOf } from "@/domain/interview";
import type { IsoDate, Workplace } from "@/domain/types";
import { Slide } from "./slide";

const WEEK = ["월", "화", "수", "목", "금", "토", "일"];

/** 면접 날을 고르는 달력. 날마다 잡힌 면접 수와 공휴일을 함께 보여 준다. 지난날만 고를 수 없다. */
export function MonthGrid({ w, day, onDay }: { w: Workplace; day: IsoDate; onDay: (d: IsoDate) => void }) {
  const id = useId();
  const [month, setMonth] = useState(day.slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const move = (n: number) => setMonth(addMonths(`${month}-01`, n).slice(0, 7));
  const arrow = "press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="지난달" disabled={month <= w.today.slice(0, 7)} onClick={() => move(-1)} className={arrow}><ChevronLeft aria-hidden className="size-5" /></button>
        <strong aria-live="polite" className="text-section">{y}년 {m}월</strong>
        <button type="button" aria-label="다음 달" onClick={() => move(1)} className={arrow}><ChevronRight aria-hidden className="size-5" /></button>
      </div>
      <div aria-hidden className="grid grid-cols-7 pb-1 text-center text-note text-sub">{WEEK.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {monthCells(month).map((d) => {
          if (!d.startsWith(month)) return <span key={d} />;
          const on = d === day;
          const count = bookedOn(w, d).length;
          const off = dayOffOf(w, d);
          const holiday = holidayOf(d);
          const note = off ? "못 봄" : holiday ?? "";
          return (
            <button
              key={d} type="button" disabled={d < w.today} aria-pressed={on} onClick={() => onDay(d)}
              aria-label={[formatDayFull(d), holiday, off && "면접을 볼 수 없는 날", count > 0 && `면접 ${count}명`].filter(Boolean).join(", ")}
              className={`press relative isolate flex h-16 min-w-0 flex-col items-center rounded-item pt-1.5 leading-[1.25] disabled:text-control ${on ? "z-10 text-white" : "enabled:hover:bg-fill"}`}
            >
              {on && <Slide id={id} className="-z-10 rounded-item bg-ink" />}
              <span className={`text-body ${d === w.today ? "font-bold underline underline-offset-4" : "font-medium"}`}>{Number(d.slice(8))}</span>
              {count > 0 && <span className="text-[11.5px] font-semibold">{count}명</span>}
              {note && <span className={`max-w-full truncate text-[11px] ${on ? "text-on-ink-sub" : "text-sub"}`}>{note}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
