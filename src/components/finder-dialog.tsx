"use client";

import { Search, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { inputLook } from "./text-field";

/** 사람을 찾는 창을 여는 버튼. 버튼의 모양은 쓰는 곳에서 정한다. */
export function FinderDialog({ label, className, button, children }: { label: string; className: string; button: ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" className={className} onClick={() => setOpen(true)}>{button}</button>
      {/* 문장 안에서도 쓸 수 있게 창은 문서 맨 바깥에 그린다. */}
      {open && createPortal(<dialog
        ref={(el) => { if (el && !el.open) el.showModal(); }}
        aria-label={label}
        onClose={close}
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="pop m-auto mt-[9vh] w-[min(620px,calc(100vw-32px))] rounded-panel bg-white p-0 text-left text-ink backdrop:bg-ink/40"
      >
        <div className="flex h-[min(620px,78vh)] flex-col gap-3 p-5 sm:p-6">{children(close)}</div>
      </dialog>, document.body)}
    </>
  );
}

/** 창 맨 위의 찾는 칸과 닫기 */
export function FinderInput({ label, placeholder, value, onChange, onEnter, onClose }: { label: string; placeholder: string; value: string; onChange: (v: string) => void; onEnter?: () => void; onClose: () => void }) {
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); onEnter?.(); }}>
      <label className="relative flex-1">
        <span className="sr-only">{label}</span>
        <Search aria-hidden className="absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-sub" />
        <input autoFocus type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputLook} w-full pl-11`} />
      </label>
      <button type="button" aria-label="닫기" onClick={onClose} className="press flex size-11 shrink-0 items-center justify-center rounded-pill hover:bg-fill"><X aria-hidden className="size-5" /></button>
    </form>
  );
}
