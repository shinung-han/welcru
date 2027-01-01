"use client";

import { Check, Undo2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { canToggle, toggleEntry } from "@/domain/history";
import { dismiss, useNotice } from "@/state/notice";
import { updateWorkplace, useWorkplace } from "@/state/store";

const SHOW_LOG = 5000;
const SHOW_NOTICE = 2800;

/** 방금 한 일을 아래에서 잠깐 알려 준다. 되돌릴 수 있으면 바로 되돌리게 한다. */
export function Toast() {
  const w = useWorkplace();
  const notice = useNotice();
  const last = w.log[0];
  const [seen, setSeen] = useState<string | undefined>(last?.id);
  // 처음 상태로 되돌리면 기록 번호가 처음부터 다시 매겨지므로, 본 번호도 함께 비운다.
  if (!last && seen) setSeen(undefined);
  const fresh = last && last.id !== seen;
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setSeen(last.id), SHOW_LOG);
    return () => clearTimeout(t);
  }, [fresh, last?.id]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => dismiss(notice.id), SHOW_NOTICE);
    return () => clearTimeout(t);
  }, [notice]);
  const text = notice ? notice.text : fresh ? (last.undone ? `되돌렸습니다: ${last.text}` : last.text) : null;
  const undoable = !notice && fresh && !last.undone && canToggle(w, last);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-40 max-sm:bottom-[calc(80px+env(safe-area-inset-bottom))] [body:has([data-bar])_&]:bottom-28 max-sm:[body:has([data-bar])_&]:bottom-[calc(200px+env(safe-area-inset-bottom))] flex justify-center">
      <AnimatePresence mode="popLayout">
        {text && (
          <motion.div
            key={notice?.id ?? last.id}
            initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.97 }}
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-pill bg-ink py-1.5 pr-2 pl-5 text-label text-white ring-1 ring-white/20"
          >
            <Check aria-hidden className="size-[18px] shrink-0" />
            <span className="min-w-0 truncate py-2">{text}</span>
            {undoable
              ? <button type="button" onClick={() => updateWorkplace((x) => toggleEntry(x, last.id))} className="press flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill border border-on-ink-sub px-4 font-semibold hover:bg-white/15 focus-visible:outline-white"><Undo2 aria-hidden className="size-4" />되돌리기</button>
              : <span className="pr-3" />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
