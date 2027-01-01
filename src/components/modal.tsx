"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { RollText } from "./roll";
import { createPortal } from "react-dom";

/** 화면 가운데에 뜨는 창. 휴대폰에서는 아래에 붙어 엄지로 누르기 쉽다. Esc나 바깥을 누르면 닫힌다. */
export function Modal({ title, wide = false, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  return createPortal(
    <dialog
      ref={(el) => { if (el && !el.open) { el.showModal(); el.querySelector("h2")?.focus(); } }}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={`pop m-auto max-h-[90vh] ${wide ? "w-[min(900px,calc(100vw-32px))]" : "w-[min(620px,calc(100vw-32px))]"} overflow-y-auto overscroll-contain rounded-panel bg-white p-0 max-sm:mx-0 max-sm:mb-0 max-sm:max-h-[88dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] text-left text-ink backdrop:bg-ink/40`}
    >
      <div className="flex flex-col gap-5 p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <h2 tabIndex={-1} className="pt-1.5 text-title font-bold outline-none"><RollText>{title}</RollText></h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="press -mr-2 flex size-11 shrink-0 items-center justify-center rounded-pill hover:bg-fill"><X aria-hidden className="size-5" /></button>
        </div>
        {children}
      </div>
    </dialog>, document.body);
}
