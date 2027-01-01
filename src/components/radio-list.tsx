"use client";

import { useId } from "react";

/** 제목과 그 결과를 함께 읽고 하나를 고르는 목록. 아직 고르지 않았으면 value는 -1이다. */
export function RadioList({ legend, items, value, onPick }: { legend: string; items: { title: string; text: string }[]; value: number; onPick: (i: number) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-label font-semibold">{legend}</legend>
      {items.map((c, n) => (
        <label key={c.title} className="grid cursor-pointer grid-cols-[22px_minmax(0,1fr)] gap-x-3.5 border-b border-line py-4">
          <input type="radio" name={name} checked={n === value} onChange={() => onPick(n)} className="mt-0.5 size-5 accent-ink" />
          <span className="flex flex-col">
            <span className={n === value ? "font-semibold" : ""}>{c.title}</span>
            <span className="text-label text-sub">{c.text}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
