"use client";

import { useRef, useState, type ComponentProps } from "react";
import { isDate } from "@/domain/dates";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "min"> & {
  value: string;
  min?: string;
  /** 제대로 된 날짜가 되었거나 비웠을 때만 부른다. */
  onDate: (date: string) => void;
};

/**
 * 날짜 칸. 달력에서 고르면 바로, 키보드로 적으면 다 적고 칸을 나가거나 Enter를 누를 때 정해진다.
 * 적는 도중의 값(1일, 0002년)은 칸에만 보인다. 잘못된 날짜로 나가면 원래 날짜로 돌아간다.
 */
export function DateInput({ value, min, onDate, ...props }: Props) {
  const [typing, setTyping] = useState<string | null>(null);
  const byKey = useRef(false);
  const done = (d: string | null) => {
    if (d !== null && d !== value && (d === "" || (isDate(d) && (!min || d >= min)))) onDate(d);
    byKey.current = false;
    setTyping(null);
  };
  return (
    <input
      {...props} type="date" min={min} max="2099-12-31" value={typing ?? value}
      onKeyDown={(e) => {
        if (e.key === "Enter") done(typing);
        else if (e.key !== "Tab") byKey.current = true;
      }}
      onChange={(e) => (byKey.current ? setTyping(e.target.value) : done(e.target.value))}
      onBlur={() => done(typing)}
    />
  );
}
