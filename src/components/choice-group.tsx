"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { iconOf, plainLabel } from "./label-icons";
import { Slide } from "./slide";

type Props<T extends string> = {
  label: string;
  options: readonly T[];
  /** 고른 값들. 하나만 고르는 곳에서도 배열로 넘긴다. */
  value: readonly T[];
  onPick: (option: T) => void;
  /** 여러 개를 함께 고를 수 있는 곳. 고른 표시가 옮겨 다니지 않는다. */
  many?: boolean;
  /** label-icons.ts에 없는 말의 아이콘. 부서처럼 사용자가 정하는 것에 쓴다. */
  picture?: (option: T) => LucideIcon | undefined;
  /** 회색 면 위에 놓을 때 */
  onFill?: boolean;
  /** 저장할 값을 고르는 입력 양식. 평소에도 테두리를 둔다. 화면을 나누어 보는 곳에는 쓰지 않는다. */
  form?: boolean;
  /** 이름 옆에 작게 붙이는 말. 예: 시간대의 시각 */
  note?: (option: T) => string;
};

/** 둥근 선택 버튼 묶음. 평소에는 바탕이 없고, 올리면 회색, 고르면 검정이다. 입력 양식(form)에서는 테두리를 둔다. 고른 표시(검정)가 누른 버튼으로 미끄러져 간다. 아이콘은 label-icons.ts에 모든 말이 있을 때만 나온다. */
export function ChoiceGroup<T extends string>({ label, options, value, onPick, many = false, onFill = false, form = false, note, picture }: Props<T>) {
  const id = useId();
  const find = (option: T) => picture?.(option) ?? iconOf(option);
  const icons = options.every(find);
  const box = useRef<HTMLDivElement>(null);
  const picked = value.join();
  // 휴대폰에서 옆으로 미는 줄일 때 고른 것이 가려지지 않게 한다.
  useEffect(() => {
    const el = box.current;
    const on = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [picked]);
  return (
    <div ref={box} role="group" aria-label={label} className={`flex ${form ? "flex-wrap gap-2" : "gap-1 max-sm:no-bar max-sm:relative max-sm:-mx-5 max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-5 sm:flex-wrap"}`}>
      {options.map((option) => {
        const on = value.includes(option);
        const Icon = icons ? find(option) : undefined;
        return (
          <button
            key={plainLabel(option)}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(option)}
            className={`press relative min-h-11 rounded-pill text-label font-semibold ${form ? `border px-4 ${on ? "border-ink" : "border-control bg-white"}` : "px-[18px] max-sm:shrink-0 max-sm:px-3.5 max-sm:whitespace-nowrap"} ${on ? `z-10 text-white ${many ? "bg-ink" : ""}` : `${form ? "text-ink" : "text-sub hover:text-ink"} ${onFill ? "hover:bg-line" : "hover:bg-fill"}`}`}
          >
            {on && !many && <Slide id={id} edge={form} />}
            <span className="relative flex items-center justify-center gap-1.5">{Icon && <Icon aria-hidden className={`-ml-0.5 size-4 shrink-0 ${form ? "" : "max-sm:hidden"}`} strokeWidth={2.2} />}{option}{note?.(option) && <span className={`text-note font-normal ${on ? "text-on-ink-sub" : "text-sub"}`}> {note(option)}</span>}</span>
          </button>
        );
      })}
    </div>
  );
}
