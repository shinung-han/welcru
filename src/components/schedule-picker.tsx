"use client";

import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { formatClock, formatDayFull, isWeekend } from "@/domain/dates";
import { holidayOf } from "@/domain/holidays";
import { bookedOn, clashesWith, dayOffOf, freeTimes, isOpen, minutesPer, openSlots, type Slot } from "@/domain/interview";
import { finishTime, isTime } from "@/domain/shift-time";
import type { Applicant, IsoDate, Workplace } from "@/domain/types";
import { setDayOff } from "@/state/actions";
import { updateWorkplace } from "@/state/store";
import { MonthGrid } from "./month-grid";
import { TimeInput } from "./time-input";
import { SectionTitle } from "./section-title";

const STATE = { 참석: "온다고 함", 기다림: "답 기다림", "보내기 전": "문자 보내기 전" };

/** 왼쪽 달력에서 날을 고르고, 오른쪽에서 그날 잡힌 면접과 빈 시간을 보며 시각을 고른다. */
export function SchedulePicker({ w, a, from, value, onChange }: { w: Workplace; a: Applicant; from?: IsoDate; value: Slot | null; onChange: (s: Slot | null) => void }) {
  const [day, setDay] = useState(() => value?.on ?? openSlots(w, 1, from)[0]?.on ?? w.today);
  const [typed, setTyped] = useState("");
  const [closing, setClosing] = useState(false);
  const [why, setWhy] = useState("");
  const booked = bookedOn(w, day);
  const off = dayOffOf(w, day);
  const holiday = holidayOf(day);
  const at = value?.on === day ? value.at : "";
  const rows = [
    ...booked.map(({ a: who, i }) => ({ at: i.at, who, i })),
    ...freeTimes(w, day, a.id).filter((t) => !booked.some(({ i }) => i.at === t)).map((t) => ({ at: t, who: null, i: null })),
  ].sort((x, y) => x.at.localeCompare(y.at));
  const pickDay = (d: IsoDate) => { setDay(d); setTyped(""); setClosing(false); onChange(null); };
  const type = (t: string) => {
    setTyped(t);
    const done = t.replace(/\D/g, "").length === 4 ? finishTime(t) : "";
    onChange(isTime(done) ? { on: day, at: done } : null);
  };
  const clash = value ? clashesWith(w, value, a.id) : [];
  return (
    <div className="grid grid-cols-1 gap-x-9 gap-y-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <MonthGrid w={w} day={day} onDay={pickDay} />
      <section aria-live="polite" className="flex min-w-0 flex-col gap-3">
        <div>
          <SectionTitle as="h3" icon={CalendarDays}>{formatDayFull(day)}</SectionTitle>
          <p className="text-label text-sub">
            {[holiday && `${holiday}입니다.`, !holiday && isWeekend(day) && "주말입니다.", booked.length ? `면접이 ${booked.length}명 잡혀 있습니다.` : "아직 잡힌 면접이 없습니다."].filter(Boolean).join(" ")}
          </p>
        </div>
        {off ? (
          <div className="flex flex-col items-start gap-2 rounded-item bg-fill px-5 py-4">
            <p>면접을 볼 수 없는 날로 정했습니다.{off.why && ` 이유: ${off.why}`}</p>
            {booked.length > 0 && <p className="text-label text-signal">이미 잡힌 {booked.map((b) => b.a.name).join(", ")} 님의 일정을 옮겨 주세요.</p>}
            <button type="button" onClick={() => updateWorkplace(setDayOff(day, null), { kind: "지원자", text: `${formatDayFull(day)}에 다시 면접을 볼 수 있게 함` })} className="min-h-11 font-semibold underline">다시 열기</button>
          </div>
        ) : (
          <>
            <ul className="flex max-h-[278px] flex-col gap-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {rows.map((r) => r.who ? (
                <li key={`${r.at}${r.who.id}`} className="grid min-h-10 grid-cols-[112px_minmax(0,1fr)] items-center gap-2 rounded-input bg-fill px-4 text-label">
                  <span>{formatClock(r.at)}</span>
                  <span className="truncate"><strong className="font-semibold">{r.who.name}</strong> <span className="text-sub">{r.who.id === a.id ? "지금 일정" : r.i!.attended !== undefined ? "마침" : STATE[r.i!.reply]}</span></span>
                </li>
              ) : (
                <li key={r.at}>
                  <button type="button" aria-pressed={at === r.at && !typed} onClick={() => { setTyped(""); onChange({ on: day, at: r.at }); }} className={`press grid min-h-11 w-full grid-cols-[112px_minmax(0,1fr)] items-center gap-2 rounded-input border px-4 text-left text-label ${at === r.at && !typed ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
                    <span className="font-semibold">{formatClock(r.at)}</span><span className={at === r.at && !typed ? "" : "text-sub"}>{at === r.at && !typed ? "골랐음" : "비어 있음"}</span>
                  </button>
                </li>
              ))}
              {!rows.length && <li className="text-label text-sub">열어 둔 면접 시간이 없는 날입니다. 그래도 잡으려면 아래에 시각을 적어 주세요.</li>}
            </ul>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label">
              <span id="typed-time">다른 시각으로 정하기</span>
              <TimeInput label="면접 시각 직접 적기" value={typed} onChange={type} />
              <span className="text-note text-sub">15시 20분은 1520</span>
            </div>
            {value && w.interviewTimes.times.includes(value.at) && !isOpen(w, value) && <p className="text-label text-signal">설정에서 쉬는 것으로 둔 시간입니다. 그래도 이 시간으로 정할 수 있습니다.</p>}
            {clash.length > 0 && <p className="text-label text-signal">{clash.map((x) => x.name).join(", ")} 님의 면접과 겹칩니다. 한 사람에 {minutesPer(w)}분씩 잡습니다. 그래도 이 시간으로 정할 수 있습니다.</p>}
            {closing ? (
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="면접을 볼 수 없는 이유" value={why} maxLength={30} placeholder="이유 (적지 않아도 됩니다)" onChange={(e) => setWhy(e.target.value)} className="h-11 min-w-0 flex-1 rounded-input border border-control px-4 text-label" />
                <button type="button" onClick={() => { updateWorkplace(setDayOff(day, why.trim()), { kind: "지원자", text: `${formatDayFull(day)}을 면접을 볼 수 없는 날로 정함` }); setClosing(false); setWhy(""); onChange(null); }} className="press min-h-11 rounded-pill px-4 text-label font-semibold hover:bg-ink/6">정하기</button>
                <button type="button" onClick={() => setClosing(false)} className="min-h-11 px-1 text-label text-sub">취소</button>
              </div>
            ) : <button type="button" onClick={() => setClosing(true)} className="min-h-10 self-start text-label text-sub underline">이날은 면접을 볼 수 없어요</button>}
          </>
        )}
      </section>
    </div>
  );
}
