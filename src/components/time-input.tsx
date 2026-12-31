"use client";

import { finishTime, typeTime } from "@/domain/shift-time";
import { inputLook } from "./text-field";

/** 숫자만 적으면 09:30처럼 바뀌는 시각 칸 */
export function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  return (
    <input
      aria-label={label} inputMode="numeric" placeholder="0930" value={value}
      onFocus={(e) => e.target.select()}
      onChange={(e) => onChange(typeTime(e.target.value))}
      onBlur={() => { const done = finishTime(value); if (done !== value) onChange(done); }}
      className={`${inputLook} w-20 px-3`}
    />
  );
}
