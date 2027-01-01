"use client";

import { motion } from "motion/react";

/** 고른 자리를 나타내는 면. 같은 id를 쓰는 버튼 사이를 미끄러져 옮겨 간다. 버튼에는 relative를, 안의 글에도 relative를 준다. */
export const Slide = ({ id, className = "rounded-pill bg-ink" }: { id: string; className?: string }) => (
  <motion.span aria-hidden layoutId={id} className={`absolute inset-0 ${className}`} />
);
