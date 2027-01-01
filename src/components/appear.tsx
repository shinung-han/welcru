"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

/** 버튼 줄에서 나타났다 사라지는 버튼. 너비도 함께 줄어 옆 버튼이 튀지 않고 미끄러진다. 줄의 간격(gap-2)까지 접는다. */
export function Appear({ show, children }: { show: boolean; children: ReactNode }) {
  const gone = { opacity: 0, scale: 0.5, width: 0, marginLeft: -8 };
  return (
    <AnimatePresence initial={false}>
      {show && <motion.span initial={gone} animate={{ opacity: 1, scale: 1, width: 44, marginLeft: 0 }} exit={gone} transition={{ duration: 0.25, ease: "easeOut" }} className="flex shrink-0 items-center justify-center">{children}</motion.span>}
    </AnimatePresence>
  );
}
