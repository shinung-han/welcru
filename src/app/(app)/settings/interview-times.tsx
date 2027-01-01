"use client";

import { CalendarCheck, CalendarX, Plus, Timer, Wallet, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateInput } from "@/components/date-input";
import { inputLook } from "@/components/text-field";
import { formatDayFull } from "@/domain/dates";
import { bookedOn, minutesPer } from "@/domain/interview";
import { setDayOff, setInterviewTimes, setPayday } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";

const LENGTHS = ["20분", "30분", "40분", "60분"];
const DAYS = ["월", "화", "수", "목", "금"];

/** 면접할 수 있는 시간표. 누르면 바로 저장하고, 아래 알림에서 되돌릴 수 있다. */
export function InterviewTimes() {
  const w = useWorkplace();
  const t = w.interviewTimes;
  const open = t.times.length * DAYS.length - t.closed.length;
  return (
    <>
      <div className="flex flex-wrap gap-x-12 gap-y-6 pb-4">
        <div className="flex flex-col gap-2">
          <SectionTitle as="h3" icon={Timer}>면접 한 번에 걸리는 시간</SectionTitle>
          <ChoiceGroup label="면접 시간" options={LENGTHS} value={[`${minutesPer(w)}분`]} onPick={(x) => Number.parseInt(x) !== minutesPer(w) && updateWorkplace(setInterviewTimes({ ...t, minutes: Number.parseInt(x) }), { kind: "지원자", text: `면접 한 번을 ${x}으로 정함` })} />
          <p className="text-note text-sub">안내 문자에 적히고, 이 시간 안에 다른 면접이 있으면 겹친다고 알립니다.</p>
        </div>
        <div className="flex flex-col gap-2">
          <SectionTitle as="h3" icon={Wallet}>급여일</SectionTitle>
          <label className="flex items-center gap-2">매월
            <select aria-label="급여일" value={w.payday} onChange={(e) => updateWorkplace(setPayday(Number(e.target.value)), { kind: "입사", text: `급여일을 매월 ${e.target.value}일로 정함` })} className={inputLook}>
              {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}일</option>)}
            </select>
          </label>
          <p className="text-note text-sub">월말에 신청한 교육비가 다음 달 이날 들어옵니다.</p>
        </div>
      </div>
      <SectionTitle as="h3" icon={CalendarCheck}>면접할 수 있는 시간</SectionTitle>
      <p className="text-sub">면접을 잡을 때 켜 둔 시간이 빈 시간으로 나옵니다. 그때그때 다른 시각을 적을 수도 있습니다.</p>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[520px] table-fixed text-center">
          <thead><tr className="border-b border-line text-note text-sub"><th scope="col" className="w-20 pb-2.5 text-left font-normal">시각</th>{DAYS.map((d) => <th key={d} scope="col" className="pb-2.5 font-normal">{d}</th>)}</tr></thead>
          <tbody>
            {t.times.map((at) => (
              <tr key={at} className="border-b border-line">
                <th scope="row" className="text-left font-semibold">{at}</th>
                {DAYS.map((d) => {
                  const key = `${d} ${at}`;
                  const on = !t.closed.includes(key);
                  return (
                    <td key={d} className="p-1">
                      <button type="button" aria-pressed={on} aria-label={`${d}요일 ${at}`} onClick={() => updateWorkplace(setInterviewTimes({ ...t, closed: on ? [...t.closed, key] : t.closed.filter((x) => x !== key) }), { kind: "지원자", text: `${d}요일 ${at} 면접 시간을 ${on ? "닫음" : "엶"}` })}
                        className={`press min-h-12 w-full rounded-item text-label font-semibold ${on ? "bg-ink text-white" : "bg-fill text-sub"}`}>{on ? "가능" : "쉼"}</button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="font-semibold">한 주에 {open}명까지 만날 수 있습니다.</p>
      <DaysOff />
    </>
  );
}

/** 휴가나 행사처럼 면접을 볼 수 없는 날 */
function DaysOff() {
  const w = useWorkplace();
  const [on, setOn] = useState("");
  const [why, setWhy] = useState("");
  const list = (w.interviewTimes.daysOff ?? []).filter((d) => d.on >= w.today);
  return (
    <section className="flex flex-col gap-3 pt-4">
      <SectionTitle as="h3" icon={CalendarX}>면접을 볼 수 없는 날</SectionTitle>
      <p className="text-sub">휴가나 행사가 있는 날을 정하면 빈 시간에서 빠집니다. 공휴일은 달력에 표시만 하고, 필요하면 면접을 잡을 수 있습니다.</p>
      <div className="flex flex-wrap items-center gap-2">
        <DateInput aria-label="면접을 볼 수 없는 날짜" min={w.today} value={on} onDate={setOn} className={inputLook} />
        <input aria-label="이유" placeholder="이유 (적지 않아도 됩니다)" maxLength={30} value={why} onChange={(e) => setWhy(e.target.value)} className={`${inputLook} min-w-0 flex-[1_1_200px]`} />
        <Button tone="secondary" icon={Plus} disabled={!on} onClick={() => { updateWorkplace(setDayOff(on, why.trim()), { kind: "지원자", text: `${formatDayFull(on)}을 면접을 볼 수 없는 날로 정함` }); setOn(""); setWhy(""); }}>추가</Button>
      </div>
      <ul>
        {list.map((d) => {
          const people = bookedOn(w, d.on);
          return (
            <li key={d.on} className="flex min-h-14 items-center gap-4 border-b border-line">
              <span className="min-w-0 flex-1"><strong className="font-semibold">{formatDayFull(d.on)}</strong>{d.why && <span className="text-sub"> {d.why}</span>}
                {people.length > 0 && <span className="block text-label text-signal">이미 잡힌 {people.map((p) => p.a.name).join(", ")} 님의 일정을 옮겨 주세요.</span>}</span>
              <button type="button" aria-label={`${formatDayFull(d.on)} 다시 열기`} onClick={() => updateWorkplace(setDayOff(d.on, null), { kind: "지원자", text: `${formatDayFull(d.on)}에 다시 면접을 볼 수 있게 함` })} className="press flex size-11 items-center justify-center rounded-pill hover:bg-fill"><X aria-hidden className="size-[18px]" /></button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
