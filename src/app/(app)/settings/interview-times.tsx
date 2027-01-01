"use client";

import { CalendarX, Plus, Timer, Wallet, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateInput } from "@/components/date-input";
import { inputLook } from "@/components/text-field";
import { formatDayFull } from "@/domain/dates";
import { bookedOn, minutesPer } from "@/domain/interview";
import { setDayOff, setInterviewTimes, setPayday } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { TimeTable } from "./time-table";
import { SectionTitle } from "@/components/section-title";

const LENGTHS = ["20분", "30분", "40분", "60분"];

/** 면접 길이, 급여일, 면접할 수 있는 시간. 누르면 바로 저장하고, 아래 알림에서 되돌릴 수 있다. */
export function InterviewTimes() {
  const w = useWorkplace();
  const t = w.interviewTimes;
  return (
    <>
      <div className="grid gap-x-12 gap-y-8 pb-6 lg:grid-cols-2">
        <div className="flex flex-col items-start gap-3">
          <SectionTitle icon={Timer}>면접 한 번에 걸리는 시간</SectionTitle>
          <ChoiceGroup form label="면접 시간" options={LENGTHS} value={[`${minutesPer(w)}분`]} onPick={(x) => Number.parseInt(x) !== minutesPer(w) && updateWorkplace(setInterviewTimes({ ...t, minutes: Number.parseInt(x) }), { kind: "지원자", text: `면접 한 번을 ${x}으로 정함` })} />
          <p className="text-label text-sub">안내 문자에 적힙니다. 이 시간 안에 다른 면접이 있으면 겹친다고 알립니다.</p>
        </div>
        <div className="flex flex-col items-start gap-3">
          <SectionTitle icon={Wallet}>급여일</SectionTitle>
          <label className="flex items-center gap-2">매월
            <select aria-label="급여일" value={w.payday} onChange={(e) => updateWorkplace(setPayday(Number(e.target.value)), { kind: "입사", text: `급여일을 매월 ${e.target.value}일로 정함` })} className={inputLook}>
              {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}일</option>)}
            </select>
          </label>
          <p className="text-label text-sub">월말에 신청한 교육비가 다음 달 이날 들어옵니다.</p>
        </div>
      </div>
      <TimeTable />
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
    <section className="flex flex-col gap-3 pt-6">
      <SectionTitle icon={CalendarX}>면접을 볼 수 없는 날</SectionTitle>
      <p className="text-sub">휴가처럼 먼 날짜를 이유와 함께 적어 둡니다. 위 표의 그 주에서도 쉬는 날로 나옵니다.</p>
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
