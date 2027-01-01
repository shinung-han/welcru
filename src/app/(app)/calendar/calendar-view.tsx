"use client";

import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { smallLook } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateInput } from "@/components/date-input";
import { PageTitle } from "@/components/page-title";
import { dayTitle, describeTime, EVENT_KINDS, eventsOf, monthCells, type CalendarEvent } from "@/domain/calendar";
import { addMonths, formatDay } from "@/domain/dates";
import { dayOffOf, interviewsOf, nextInterviewDay } from "@/domain/interview";
import { holidayOf } from "@/domain/holidays";
import { inputLook } from "@/components/text-field";
import { useWorkplace } from "@/state/store";

const FILTERS = ["전체", ...EVENT_KINDS] as const;
const WEEK = ["월", "화", "수", "목", "금", "토", "일"];

/** 하루 칸에 적을 세 줄. 면접은 사람 수로 묶는다. */
function linesOf(events: CalendarEvent[]): { text: string; kind: CalendarEvent["kind"] }[] {
  const meet = events.filter((e) => e.kind === "면접").length;
  const lines = [
    ...(meet ? [{ text: `면접 ${meet}명`, kind: "면접" as const }] : []),
    ...events.filter((e) => e.kind !== "면접").map((e) => ({ kind: e.kind, text: e.kind === "기타" ? e.name : `${e.kind === "퇴사" ? "퇴사" : e.kind === "30일 점검" ? "점검" : e.text.includes("교육") ? "교육" : "발령"} ${e.name}` })),
  ];
  return lines.length > 3 ? [...lines.slice(0, 2), { text: `외 ${lines.length - 2}건`, kind: "기타" }] : lines;
}

export function CalendarView() {
  const w = useWorkplace();
  const [month, setMonth] = useState(w.today.slice(0, 7));
  const [way, setWay] = useState(1);
  const [day, setDay] = useState(() => (interviewsOf(w).some(({ i }) => i.on === nextInterviewDay(w)) ? nextInterviewDay(w) : w.today));
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("전체");
  const events = useMemo(() => Map.groupBy(eventsOf(w).filter((e) => filter === "전체" || e.kind === filter), (e) => e.on), [w, filter]);
  const picked = events.get(day) ?? [];
  const next = interviewsOf(w).filter(({ i }) => i.on >= w.today && i.attended === undefined);
  const leaving = w.staff.filter((p) => p.lastDay && p.lastDay >= w.today).length;
  const move = (n: number) => { setWay(n); setMonth(addMonths(`${month}-01`, n).slice(0, 7)); };
  const show = (next: string) => { if (next !== month) { setWay(next > month ? 1 : -1); setMonth(next); } };
  const goTo = (d: string) => { show(d.slice(0, 7)); setDay(d); };
  const off = dayOffOf(w, day);
  const note = [holidayOf(day), off && `면접을 볼 수 없는 날${off.why && ` (${off.why})`}`].filter(Boolean).join(", ");
  const care = picked.filter((e) => e.signal).length;
  return (
    <>
      <PageTitle title={next.length ? `앞으로 면접이 ${next.length}건 있고 퇴사 예정은 ${leaving}명입니다` : `남은 면접이 없고 퇴사 예정은 ${leaving}명입니다`}>
        날짜를 누르면 그날의 사람과 할 일이 나옵니다.
      </PageTitle>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-9">
        <section className="min-w-0 flex-[1_1_640px]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 max-sm:flex-col max-sm:flex-nowrap max-sm:items-stretch">
            <div className="flex items-center gap-1 max-sm:justify-center">
              <button type="button" aria-label="지난달" onClick={() => move(-1)} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill"><ChevronLeft aria-hidden className="size-5" /></button>
              <MonthPicker month={month} today={w.today} day={day} onMonth={show} onDay={goTo} />
              <button type="button" aria-label="다음 달" onClick={() => move(1)} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill"><ChevronRight aria-hidden className="size-5" /></button>
            </div>
            <ChoiceGroup label="종류" options={FILTERS} value={[filter]} onPick={setFilter} />
          </div>
          <div className="overflow-hidden rounded-item border border-line">
          <div aria-hidden className="grid grid-cols-7 border-b border-line bg-hover py-2 text-center text-note text-sub">{WEEK.map((d) => <span key={d}>{d}</span>)}</div>
            <AnimatePresence mode="popLayout" initial={false} custom={way}>
              <motion.div key={month} initial={{ opacity: 0, x: way * 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: way * -60 }} className="grid grid-cols-7">
                {monthCells(month).map((d) => {
                  const list = events.get(d) ?? [];
                  const on = d === day;
                  const today = d === w.today;
                  const mark = [holidayOf(d), dayOffOf(w, d) && "면접 쉼"].filter(Boolean).join(", ");
                  return (
                    <button
                      key={d} type="button" aria-pressed={on} aria-label={`${formatDay(d)}${mark && `, ${mark}`}${list.length ? `, ${list.map((e) => `${e.name} ${e.text}`).join(", ")}` : ""}`} onClick={() => setDay(d)}
                      className={`flex h-[74px] min-w-0 flex-col items-center gap-0.5 border-r border-b border-line px-0.5 py-1.5 transition-colors -outline-offset-2 nth-[7n]:border-r-0 nth-last-[-n+7]:border-b-0 sm:h-[112px] sm:items-start sm:px-2.5 sm:py-2 ${on ? "bg-fill shadow-[inset_0_0_0_1.5px_var(--color-ink)]" : "hover:bg-hover"} ${d.startsWith(month) ? "" : "bg-hover text-sub"}`}
                    >
                      <span className={`flex h-7 items-center justify-center rounded-pill text-label ${today ? "w-7 bg-ink font-semibold text-white" : ""}`}>{Number(d.slice(8))}</span>
                      {mark && <span className="w-full truncate text-center text-[11px] leading-tight text-sub sm:text-left sm:text-[12.5px]">{mark}</span>}
                      <span className="hidden w-full flex-col text-left text-[12.5px] leading-[1.45] sm:flex">
                        {linesOf(list).map((l) => <span key={l.text} className={`truncate ${l.kind === "면접" ? "font-semibold" : l.kind === "퇴사" ? "text-signal" : ""}`}>{l.text}</span>)}
                      </span>
                      {list.length > 0 && <span aria-hidden className="size-1.5 rounded-pill bg-ink sm:hidden" />}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
        <section className="w-full lg:max-w-[340px] lg:flex-[1_1_300px]" aria-live="polite">
          <h2 className="text-title font-bold">{dayTitle(day)}</h2>
          <p className="pb-3 text-sub">{note && `${note}. `}{!picked.length ? "예정된 일이 없습니다." : care ? `챙겨야 할 일이 ${care}건 있습니다.` : `일정 ${picked.length}건`}</p>
          <ul key={`${day}${filter}`} className="rise">
            {picked.map((e, i) => (
              <li key={`${e.kind}${e.name}${e.text}${i}`}>
                <Link href={e.href} className="group grid grid-cols-[104px_minmax(0,1fr)_16px] max-sm:grid-cols-[96px_minmax(0,1fr)_16px] items-center gap-2 border-b border-line py-3 row-hover">
                  <span className="text-label text-sub">{describeTime(e)}</span>
                  <span><strong className="block font-semibold">{e.name}</strong><span className={`text-label ${e.signal ? "text-signal" : "text-sub"}`}>{e.text}</span></span>
                  <ArrowRight aria-hidden className="size-4 text-control transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

/** 연도와 달을 바로 고르거나 날짜를 적어 옮긴다. */
function MonthPicker({ month, today, day, onMonth, onDay }: { month: string; today: string; day: string; onMonth: (m: string) => void; onDay: (d: string) => void }) {
  const [open, setOpen] = useState(false);
  const [year, m] = month.split("-").map(Number);
  const [shown, setShown] = useState(year);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => { setOpen(false); opener.current?.focus(); };
  const arrow = "press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30";
  return (
    <div ref={box} className="relative" onKeyDown={(e) => { if (e.key === "Escape" && open) close(); }}>
      <h2 aria-live="polite">
        <button ref={opener} type="button" aria-expanded={open} aria-label={`${year}년 ${m}월, 다른 달 고르기`} onClick={() => { setShown(year); setOpen(!open); }} className="press flex min-h-11 min-w-[150px] items-center justify-center gap-1 rounded-pill px-3 text-title font-bold hover:bg-fill">
          {year}년 {m}월<ChevronDown aria-hidden className={`size-5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <AnimatePresence>
        {open && (
          <motion.div role="group" aria-label="연도와 달 고르기" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="absolute top-full -left-12 z-20 mt-2 flex w-[272px] flex-col gap-3 rounded-panel border border-control bg-white p-4 sm:w-[300px]">
            <div className="flex items-center justify-between">
              <button type="button" aria-label="지난해" disabled={shown <= 2000} onClick={() => setShown(shown - 1)} className={arrow}><ChevronLeft aria-hidden className="size-5" /></button>
              <strong aria-live="polite" className="text-section">{shown}년</strong>
              <button type="button" aria-label="다음 해" disabled={shown >= 2099} onClick={() => setShown(shown + 1)} className={arrow}><ChevronRight aria-hidden className="size-5" /></button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 12 }, (_, i) => {
                const value = `${shown}-${String(i + 1).padStart(2, "0")}`;
                return <button key={value} type="button" aria-pressed={value === month} onClick={() => { onMonth(value); close(); }} className={`press min-h-11 rounded-input text-label ${value === month ? "bg-ink font-semibold text-white" : "hover:bg-fill"} ${today.startsWith(value) && value !== month ? "font-bold" : ""}`}>{i + 1}월</button>;
              })}
            </div>
            <label className="flex flex-col gap-1 border-t border-line pt-3 text-note text-sub">날짜로 바로 가기
              <DateInput value={day} onDate={(d) => { if (d) { onDay(d); close(); } }} className={`${inputLook} w-full`} />
            </label>
            <button type="button" onClick={() => { onDay(today); close(); }} className={smallLook}>오늘로 가기</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
