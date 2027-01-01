"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { tie } from "./tie";

const DIGITS = "0123456789".split("");

/** 숫자가 아래에서 굴러 올라와 멈춘다. 자릿수는 오른쪽부터 짝지어 9에서 10이 되어도 자연스럽다. */
export function Roll({ value, delay = 0 }: { value: number; delay?: number }) {
  const digits = String(value).split("");
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">{value}</span>
      <span aria-hidden data-roll>
        {digits.map((d, i) => {
          const place = digits.length - i;
          return (
            <span key={place} className="relative inline-block [clip-path:inset(0_-1px)]">
              <span className="invisible">{d}</span>
              <motion.span
                className="absolute inset-x-0 top-0 text-center"
                initial={{ y: "0%" }}
                animate={{ y: `${-Number(d) * 10}%` }}
                transition={{ type: "spring", stiffness: 90, damping: 18, mass: 0.9, delay: delay + i * 0.06 }}
              >
                {DIGITS.map((n) => <span key={n} className="block">{n}</span>)}
              </motion.span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

/** 문장 속의 "6명", "4곳" 같은 수만 굴린다. 날짜, 시각, "6개월" 같은 기간은 그대로 둔다. 글이 아닌 것이 섞이면 손대지 않는다. */
export function RollText({ children }: { children: ReactNode }) {
  const parts = Array.isArray(children) ? children : [children];
  if (!parts.every((x) => typeof x === "string" || typeof x === "number")) return children;
  return parts.join("").split(/(\d+(?:명|건|곳|번|가지|개(?!월)|%)\S*)/).map((part, i) => {
    if (i % 2 === 0) return <span key={i}>{tie(part)}</span>;
    const n = part.match(/^\d+/)![0];
    return <span key={i} className="whitespace-nowrap"><Roll value={Number(n)} delay={0.1} />{part.slice(n.length)}</span>;
  });
}
