"use client";

import { Check, Undo2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { canToggle, toggleEntry } from "@/domain/history";
import { updateWorkplace, useWorkplace } from "@/state/store";

/** 방금 바꾼 일을 아래에서 알려 준다. 되돌릴 수 있으면 바로 되돌리게 한다. */
export function Toast() {
  const w = useWorkplace();
  const last = w.log[0];
  const [seen, setSeen] = useState(last?.id);
  const fresh = last && last.id !== seen;
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setSeen(last.id), 5000);
    return () => clearTimeout(t);
  }, [fresh, last?.id]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-40 flex justify-center">
      <AnimatePresence mode="popLayout">
        {fresh && (
          <motion.div
            key={last.id}
            initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.97 }}
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-pill bg-ink py-1.5 pr-2 pl-5 text-label text-white ring-1 ring-white/20"
          >
            <Check aria-hidden className="size-[18px] shrink-0" />
            <span className="min-w-0 truncate py-2">{last.undone ? `되돌렸습니다: ${last.text}` : last.text}</span>
            {!last.undone && canToggle(w, last)
              ? <button type="button" onClick={() => updateWorkplace((x) => toggleEntry(x, last.id))} className="press flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill bg-white/15 px-4 font-semibold hover:bg-white/25 focus-visible:outline-white"><Undo2 aria-hidden className="size-4" />되돌리기</button>
              : <span className="pr-3" />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
