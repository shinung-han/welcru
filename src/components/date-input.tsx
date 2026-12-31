"use client";

import { useState, type ComponentProps } from "react";
import { isDate } from "@/domain/dates";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "min"> & {
  value: string;
  min?: string;
  /** 제대로 된 날짜가 되었거나 비웠을 때만 부른다. */
  onDate: (date: string) => void;
};

/** 날짜 칸. 연도를 적는 도중의 값은 칸에만 보이고 저장되지 않는다. 다 적지 않고 나가면 원래 날짜로 돌아간다. */
export function DateInput({ value, min, onDate, ...props }: Props) {
  const [typing, setTyping] = useState<string | null>(null);
  const ok = (d: string) => isDate(d) && (!min || d >= min);
  return (
    <input
      {...props} type="date" min={min} max="2099-12-31" value={typing ?? value}
      onChange={(e) => {
        const d = e.target.value;
        setTyping(d);
        if (d !== value && (d === "" || ok(d))) onDate(d);
      }}
      onBlur={() => setTyping(null)}
    />
  );
}
