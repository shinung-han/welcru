"use client";

import { useState } from "react";
import { formatClock, formatDay, weekdayOf } from "@/domain/dates";
import { openSlots, type Slot } from "@/domain/interview";
import type { Workplace } from "@/domain/types";

/** 비어 있는 면접 시간. 날짜를 고르고 시각을 누른다. */
export function SlotPicker({ w, label, onPick }: { w: Workplace; label: string; onPick: (s: Slot) => void }) {
  const slots = openSlots(w);
  const days = [...new Set(slots.map((s) => s.on))].slice(0, 5);
  const [picked, setPicked] = useState("");
  const day = days.includes(picked) ? picked : days[0];
  if (!day) return <p className="text-sub">앞으로 2주 안에 비어 있는 시간이 없습니다. 설정에서 면접 시간을 더 열어 주세요.</p>;
  const pill = "press min-h-11 rounded-pill px-4 text-label font-semibold";
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-label text-sub">{label}</p>
      <div role="group" aria-label="면접 날짜" className="flex flex-wrap gap-2">
        {days.map((d) => <button key={d} type="button" aria-pressed={d === day} onClick={() => setPicked(d)} className={`${pill} ${d === day ? "bg-ink text-white" : "bg-fill hover:bg-line"}`}>{formatDay(d)} {weekdayOf(d)}</button>)}
      </div>
      <div key={day} role="group" aria-label="면접 시각" className="rise flex flex-wrap gap-2">
        {slots.filter((s) => s.on === day).map((s) => <button key={s.at} type="button" onClick={() => onPick(s)} className={`${pill} border border-control bg-white hover:bg-fill`}>{formatClock(s.at)}</button>)}
      </div>
    </div>
  );
}
