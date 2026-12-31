"use client";

import { MotionConfig } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { useDemoOrNull } from "@/state/store";

/** 내 정보에서 움직임을 끄거나 기기에서 줄이면 함께 줄인다. */
export function MotionSetting({ children }: { children: ReactNode }) {
  const calm = useDemoOrNull()?.calm ?? false;
  useEffect(() => { document.documentElement.toggleAttribute("data-calm", calm); }, [calm]);
  return (
    <MotionConfig reducedMotion={calm ? "always" : "user"} transition={{ type: "spring", stiffness: 260, damping: 28 }}>
      {children}
    </MotionConfig>
  );
}
