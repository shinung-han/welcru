"use client";

import { CalendarCheck, ChevronLeft, ChevronRight, Plus, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { ColumnHead } from "@/components/column-head";
import { SectionTitle } from "@/components/section-title";
import { TimeInput } from "@/components/time-input";
import { addDays, formatDay, formatDayFull, mondayOf } from "@/domain/dates";
import { holidayOf } from "@/domain/holidays";
import { bookedClosed, bookedOn, dayOffOf, formatSlot, isOpen, openWeekly } from "@/domain/interview";
import { finishTime, isTime } from "@/domain/shift-time";
import { addInterviewTime, openDate, removeInterviewTime, resetDates, setDateTimes, setDayOff, setWeeklyTimes, type Change } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const WEEKLY = "매주 기본";
const DATED = "날짜별로 다르게";
type Column = { key: string; head: string; name: string; note: string; past: boolean; off: boolean; open: (at: string) => boolean; own: (at: string) => boolean; who: (at: string) => string; set: (ats: string[], open: boolean) => Change };

/** 면접할 수 있는 시간. 매주 기본을 정해 두고, 어느 주의 어느 날만 다르게 바꾼다. */
export function TimeTable() {
  const w = useWorkplace();
  const [tab, setTab] = useState<typeof WEEKLY | typeof DATED>(WEEKLY);
  const thisWeek = mondayOf(w.today);
  const [monday, setMonday] = useState(thisWeek);
  const [typed, setTyped] = useState("");
  const { times, changes } = w.interviewTimes;
  const dated = tab === DATED;
  const dates = DAYS.map((_, i) => addDays(monday, i));
  const touched = dates.some((on) => dayOffOf(w, on) || Object.keys(changes).some((k) => k.startsWith(on)));
  const save = (change: Change, text: string) => updateWorkplace(change, { kind: "지원자", text });

  const columns: Column[] = DAYS.map((d, i) => {
    if (!dated) return { key: d, head: d, name: `매주 ${d}요일`, note: "", past: false, off: false, open: (at) => openWeekly(w, d, at), own: () => false, who: () => "", set: (ats, open) => setWeeklyTimes(d, ats, open) };
    const on = dates[i];
    const booked = bookedOn(w, on);
    return {
      key: on, head: `${d} ${Number(on.slice(8))}일`, name: formatDayFull(on), past: on < w.today, off: Boolean(dayOffOf(w, on)),
      note: [holidayOf(on), booked.length > 0 && `면접 ${booked.length}명`].filter(Boolean).join(", "),
      open: (at) => isOpen(w, { on, at }), own: (at) => `${on} ${at}` in changes, who: (at) => booked.filter(({ i }) => i.at === at).map(({ a }) => a.name).join(", "),
      set: (ats, open) => setDateTimes(on, ats, open),
    };
  });
  const toggleDay = (c: Column) => {
    const open = times.some(c.open);
    save(dated ? (open ? setDayOff(c.key, "") : openDate(c.key)) : c.set(times, !open), `${c.name} 면접 시간을 모두 ${open ? "닫음" : "엶"}`);
  };
  const time = finishTime(typed);
  const canAdd = isTime(time) && !times.includes(time);
  const stuck = bookedClosed(w);
  const arrow = "press flex size-11 items-center justify-center rounded-pill hover:bg-fill disabled:opacity-30";
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle icon={CalendarCheck}>면접할 수 있는 시간</SectionTitle>
      <p className="text-sub">{dated ? "여기서 바꾼 칸은 그 날짜에만 적용됩니다. 매주 기본은 그대로입니다." : "매주 되풀이되는 시간입니다. 어느 날만 다르면 \"날짜별로 다르게\"에서 바꿉니다."}</p>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <ChoiceGroup label="무엇을 정할지" options={[WEEKLY, DATED] as const} value={[tab]} onPick={setTab} />
        <div className={`flex items-center gap-1 ${dated ? "" : "invisible"}`}>
          <button type="button" aria-label="지난주" disabled={monday <= thisWeek} onClick={() => setMonday(addDays(monday, -7))} className={arrow}><ChevronLeft aria-hidden className="size-5" /></button>
          <strong aria-live="polite" className="min-w-44 text-center font-semibold">{monday === thisWeek ? "이번 주 " : monday === addDays(thisWeek, 7) ? "다음 주 " : ""}{formatDay(monday)}~{formatDay(addDays(monday, 6))}</strong>
          <button type="button" aria-label="다음 주" onClick={() => setMonday(addDays(monday, 7))} className={arrow}><ChevronRight aria-hidden className="size-5" /></button>
        </div>
      </div>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full table-fixed sm:min-w-[660px] text-center">
          <thead>
            <tr className="border-b border-line text-note text-sub">
              <th scope="col" className="w-24 font-normal max-sm:w-14"><ColumnHead>시각</ColumnHead></th>
              {columns.map((c) => {
                const open = times.some(c.open);
                return (
                  <th key={c.key} scope="col" className="h-[84px] px-1 align-top max-sm:px-0 font-normal">
                    <span className={`block text-label font-semibold max-sm:text-note max-sm:leading-tight ${c.past ? "text-control" : "text-ink"}`}>{c.head}</span>
                    <span className="block h-[18px] truncate text-[11.5px]">{c.note.replace("면접 ", "") !== c.note ? <><span className="max-sm:hidden">{c.note}</span><span className="sm:hidden">{c.note.replace("면접 ", "")}</span></> : c.note}</span>
                    <button type="button" disabled={c.past || !times.length} aria-label={`${c.name} 모두 ${open ? "닫기" : "열기"}`} onClick={() => toggleDay(c)} className="press min-h-9 rounded-pill px-2 max-sm:w-full max-sm:px-0 text-note whitespace-nowrap underline underline-offset-4 enabled:hover:bg-fill disabled:invisible"><span className="max-sm:hidden">모두 </span>{open ? "닫기" : "열기"}</button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {times.map((at) => (
              <tr key={at} className="border-b border-line">
                <th scope="row" className="font-semibold">
                  <span className="flex items-center justify-center max-sm:flex-col max-sm:text-label">{at}
                    {!dated && <button type="button" aria-label={`${at} 줄 지우기`} onClick={() => save(removeInterviewTime(at), `면접 시각 ${at}을 지움`)} className="press flex size-9 items-center justify-center rounded-pill text-sub hover:bg-fill"><X aria-hidden className="size-4" /></button>}
                  </span>
                </th>
                {columns.map((c) => {
                  const on = c.open(at);
                  const who = c.who(at);
                  return (
                    <td key={c.key} className="p-1 max-sm:px-0.5">
                      <button type="button" aria-pressed={on} disabled={c.past || c.off} aria-label={[`${c.name} ${at}`, who && `${who} 님 면접`, c.own(at) && "이 날짜만 다름"].filter(Boolean).join(", ")}
                        onClick={() => save(c.set([at], !on), `${c.name} ${at} 면접 시간을 ${on ? "닫음" : "엶"}`)}
                        className={`press relative flex h-12 w-full flex-col items-center justify-center rounded-item text-label leading-tight font-semibold max-sm:text-note disabled:opacity-35 ${on ? "bg-ink text-white" : "text-sub enabled:hover:bg-fill enabled:hover:text-ink"}`}>
                        {on ? "가능" : "쉼"}
                        {who && <span className={`max-w-full truncate px-1 text-[11.5px] max-sm:px-0 max-sm:text-[11px] max-sm:tracking-tighter font-medium ${on ? "text-on-ink-sub" : "text-signal"}`}>{who}</span>}
                        {c.own(at) && !c.off && <span aria-hidden className="absolute top-1.5 right-2 size-2 rounded-pill bg-signal" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-2 text-label">
        <div className="flex flex-wrap items-center gap-2">
          <TimeInput label="더할 면접 시각" value={typed} onChange={setTyped} />
          <Button tone="secondary" icon={Plus} disabled={!canAdd} onClick={() => { save(addInterviewTime(time), `면접 시각 ${time}을 더함`); setTyped(""); }}>시각 추가</Button>
          <span className="text-sub">추가한 줄은 모두 쉼이니 필요한 칸만 누르세요.</span>
        </div>
        <div className={`flex flex-wrap items-center gap-3 ${dated ? "" : "invisible"}`}>
          <span className="flex items-center gap-1.5 text-sub"><span aria-hidden className="size-2 rounded-pill bg-signal" />매주 기본과 다른 칸</span>
          <Button tone="secondary" icon={RotateCcw} disabled={!touched} onClick={() => save(resetDates(dates), `${formatDay(monday)} 주의 면접 시간을 매주 기본으로 되돌림`)}>기본으로</Button>
        </div>
      </div>
      {stuck.length > 0 && (
        <div className="rounded-item bg-fill px-5 py-4 text-label">
          <p className="font-semibold text-signal">쉬는 시간에 이미 잡힌 면접이 {stuck.length}건 있습니다</p>
          <p className="text-sub">면접은 취소되지 않았습니다. 옮기려면 이름을 누르세요.</p>
          <ul className="flex flex-wrap gap-x-5">{stuck.map(({ a, i }) => <li key={a.id}><Link href={`/people/${a.id}`} className="flex min-h-11 items-center gap-1.5"><strong className="font-semibold underline underline-offset-4">{a.name}</strong>{formatSlot(i)}</Link></li>)}</ul>
        </div>
      )}
    </section>
  );
}
