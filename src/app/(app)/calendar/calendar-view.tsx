"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { dayTitle, describeTime, EVENT_KINDS, eventsOf, monthCells, type CalendarEvent } from "@/domain/calendar";
import { addMonths, formatDay } from "@/domain/dates";
import { interviewsOf, nextWorkday } from "@/domain/interview";
import { useWorkplace } from "@/state/store";

const FILTERS = ["전체", ...EVENT_KINDS] as const;
const WEEK = ["월", "화", "수", "목", "금", "토", "일"];

/** 하루 칸에 적을 두 줄. 면접은 사람 수로 묶는다. */
function linesOf(events: CalendarEvent[]): { text: string; kind: CalendarEvent["kind"] }[] {
  const meet = events.filter((e) => e.kind === "면접").length;
  const lines = [
    ...(meet ? [{ text: `면접 ${meet}명`, kind: "면접" as const }] : []),
    ...events.filter((e) => e.kind !== "면접").map((e) => ({ kind: e.kind, text: e.kind === "기타" ? e.name : `${e.kind === "퇴사" ? "퇴사" : e.kind === "30일 점검" ? "점검" : e.text.includes("교육") ? "교육" : "입사"} ${e.name}` })),
  ];
  return lines.length > 2 ? [lines[0], { text: `외 ${lines.length - 1}건`, kind: "기타" }] : lines;
}

export function CalendarView() {
  const w = useWorkplace();
  const [month, setMonth] = useState(w.today.slice(0, 7));
  const [way, setWay] = useState(1);
  const [day, setDay] = useState(() => (interviewsOf(w).some(({ i }) => i.on === nextWorkday(w.today)) ? nextWorkday(w.today) : w.today));
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("전체");
  const events = useMemo(() => Map.groupBy(eventsOf(w).filter((e) => filter === "전체" || e.kind === filter), (e) => e.on), [w, filter]);
  const picked = events.get(day) ?? [];
  const next = interviewsOf(w).filter(({ i }) => i.on >= w.today && i.attended === undefined);
  const leaving = w.staff.filter((p) => p.lastDay && p.lastDay >= w.today).length;
  const move = (n: number) => { setWay(n); setMonth(addMonths(`${month}-01`, n).slice(0, 7)); };
  const [year, m] = month.split("-").map(Number);
  const care = picked.filter((e) => e.signal).length;
  return (
    <>
      <PageTitle title={next.length ? `앞으로 면접이 ${next.length}건 있고, 퇴사 예정은 ${leaving}명입니다` : `남은 면접이 없고, 퇴사 예정은 ${leaving}명입니다`}>
        날짜를 누르면 그날의 사람과 할 일이 나옵니다.
      </PageTitle>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-9">
        <section className="min-w-0 flex-[1_1_640px]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-1">
              <button type="button" aria-label="지난달" onClick={() => move(-1)} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill"><ChevronLeft aria-hidden className="size-5" /></button>
              <h2 aria-live="polite" className="min-w-[124px] text-center text-title font-bold">{year}년 {m}월</h2>
              <button type="button" aria-label="다음 달" onClick={() => move(1)} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill"><ChevronRight aria-hidden className="size-5" /></button>
            </div>
            <ChoiceGroup label="종류" options={FILTERS} value={[filter]} onPick={setFilter} />
          </div>
          <div aria-hidden className="grid grid-cols-7 border-b border-line pb-2 text-center text-note text-sub">{WEEK.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false} custom={way}>
              <motion.div key={month} initial={{ opacity: 0, x: way * 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: way * -60 }} className="grid grid-cols-7">
                {monthCells(month).map((d) => {
                  const list = events.get(d) ?? [];
                  const on = d === day;
                  const today = d === w.today;
                  return (
                    <button
                      key={d} type="button" aria-pressed={on} aria-label={`${formatDay(d)}${list.length ? `, ${list.map((e) => `${e.name} ${e.text}`).join(", ")}` : ""}`} onClick={() => setDay(d)}
                      className={`flex h-[74px] min-w-0 flex-col items-center gap-0.5 rounded-item px-0.5 py-1.5 transition-colors sm:h-[96px] sm:items-start sm:px-2 ${on ? "bg-fill" : "hover:bg-hover"} ${d.startsWith(month) ? "" : "text-control"}`}
                    >
                      <span className={`flex size-7 items-center justify-center rounded-pill text-label ${today ? "bg-ink font-semibold text-white" : ""}`}>{Number(d.slice(8))}</span>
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
          <p className="pb-3 text-sub">{!picked.length ? "예정된 일이 없습니다." : care ? `챙겨야 할 일이 ${care}건 있습니다.` : `일정 ${picked.length}건`}</p>
          <ul key={`${day}${filter}`} className="rise">
            {picked.map((e, i) => (
              <li key={`${e.kind}${e.name}${e.text}${i}`}>
                <Link href={e.href} className="group grid grid-cols-[104px_minmax(0,1fr)_16px] items-center gap-2 border-b border-line py-3 hover:bg-hover">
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
