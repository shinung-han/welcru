"use client";

import type { LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";

type Item = { icon: LucideIcon; text: string; /** 위 항목과 선으로 나눈다. */ apart?: boolean; run: () => void };
const WIDTH = 168;

/** 자주 쓰지 않는 일을 담는 작은 메뉴. 브라우저의 popover라 목록에 가려지거나 잘리지 않고, 바깥이나 Esc를 누르면 닫힌다. */
export function MoreMenu({ label, icon: Icon, items }: { label: string; icon: LucideIcon; items: Item[] }) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const closedAt = useRef(0);
  function open(button: HTMLButtonElement) {
    // 열린 채로 버튼을 다시 누르면 브라우저가 먼저 닫는다. 그때는 다시 열지 않는다.
    if (performance.now() - closedAt.current < 250) return;
    const r = button.getBoundingClientRect();
    const height = items.length * 44 + 30;
    setAt({ left: Math.max(8, r.right - WIDTH), top: r.bottom + height > innerHeight ? r.top - height - 4 : r.bottom + 6 });
  }
  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="true" aria-expanded={Boolean(at)} onClick={(e) => open(e.currentTarget)} className="press flex size-11 shrink-0 items-center justify-center rounded-pill border border-line bg-white hover:border-ink">
        <Icon aria-hidden className="size-[18px]" />
      </button>
      {at && createPortal(
        <div popover="auto" ref={(el) => { if (el && !el.matches(":popover-open")) { el.showPopover(); el.querySelector("button")?.focus(); } }}
          onToggle={(e) => { if (e.newState === "closed") { closedAt.current = performance.now(); setAt(null); } }}
          style={{ ...at, width: WIDTH }} className="[animation:rise_0.2s_ease-out] fixed m-0 rounded-item border border-line bg-white p-1.5 text-ink">
          {items.map(({ icon: I, text, apart, run }) => (
            <div key={text} className={apart ? "mt-1.5 border-t border-line pt-1.5" : ""}>
              <button type="button" onClick={(e) => { e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); run(); }} className="press flex min-h-11 w-full items-center gap-2.5 rounded-input px-3 text-left text-label font-medium hover:bg-fill"><I aria-hidden className="size-[18px]" />{text}</button>
            </div>
          ))}
        </div>, document.body)}
    </>
  );
}
