"use client";

import { ChevronDown } from "lucide-react";
import { useId, useRef } from "react";
import { DEPT_PICTURES } from "@/components/dept-icon";
import { Slide } from "@/components/slide";
import { DEPT_ICONS, deptIconOf, type DeptIconId } from "@/domain/dept-icon";

const WIDTH = 300;

/** 부서 아이콘을 고르는 작은 창. 브라우저의 popover라 아래 내용을 밀지 않고, 바깥이나 Esc를 누르면 닫힌다. */
export function IconPicker({ d, onPick }: { d: { name: string; icon?: string }; onPick: (icon: DeptIconId) => void }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const now = deptIconOf(d);
  const Now = DEPT_PICTURES[now];
  function place(button: HTMLElement) {
    const r = button.getBoundingClientRect();
    const height = 330;
    const style = box.current!.style;
    style.left = `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - WIDTH - 8))}px`;
    style.top = `${r.bottom + 6 + height > innerHeight ? Math.max(8, r.top - height - 6) : r.bottom + 6}px`;
  }
  return (
    <>
      <button type="button" popoverTarget={id} onClick={(e) => place(e.currentTarget)} aria-label={`${d.name || "이름 없는 부서"} 아이콘 바꾸기, 지금은 ${DEPT_ICONS[now]}`} title="아이콘 바꾸기" className="press flex h-12 items-center gap-1 rounded-input border border-control bg-white px-3 hover:bg-hover">
        <Now aria-hidden className="size-[22px]" /><ChevronDown aria-hidden className="size-4 text-sub" />
      </button>
      <div ref={box} id={id} popover="auto" style={{ width: WIDTH }} className="fixed m-0 rounded-panel border border-line bg-white p-3 text-ink open:[animation:rise_0.2s_ease-out]">
        <p className="px-1.5 pb-2 text-label font-semibold">{d.name || "부서"} 아이콘</p>
        <div role="group" aria-label="아이콘" className="grid grid-cols-6 gap-0.5">
          {(Object.keys(DEPT_ICONS) as DeptIconId[]).map((k) => {
            const I = DEPT_PICTURES[k];
            return (
              <button key={k} type="button" aria-pressed={k === now} aria-label={DEPT_ICONS[k]} title={DEPT_ICONS[k]} onClick={() => { onPick(k); box.current?.hidePopover(); }} className={`press relative flex size-11 items-center justify-center rounded-pill ${k === now ? "text-white" : "hover:bg-fill"}`}>
                {k === now && <Slide id={id} />}<I aria-hidden className="relative size-5" />
              </button>
            );
          })}
        </div>
        <p className="px-1.5 pt-2 text-note text-sub">저장을 누르면 다른 화면에도 바뀝니다.</p>
      </div>
    </>
  );
}
