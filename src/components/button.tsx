import Link from "next/link";
import type { ComponentProps } from "react";

const tones = {
  /** 화면에서 가장 중요한 행동 하나 */
  primary: "bg-ink text-white",
  secondary: "bg-fill text-ink",
  /** 검정 면 위에서 쓰는 버튼 */
  inverse: "bg-white text-ink focus-visible:outline-white",
};
type Tone = keyof typeof tones;

const look = (tone: Tone, className = "") =>
  `inline-flex min-h-12 items-center justify-center rounded-pill px-6 text-body font-semibold disabled:bg-line disabled:text-sub ${tones[tone]} ${className}`;

export function Button({ tone = "primary", className, type = "button", ...props }: ComponentProps<"button"> & { tone?: Tone }) {
  return <button type={type} className={look(tone, className)} {...props} />;
}

export function ButtonLink({ tone = "primary", className, ...props }: ComponentProps<typeof Link> & { tone?: Tone; className?: string }) {
  return <Link className={look(tone, className)} {...props} />;
}
