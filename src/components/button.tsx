import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

const tones = {
  /** 화면에서 가장 중요한 행동 하나 */
  primary: "bg-ink text-white not-disabled:hover:bg-ink-hover disabled:bg-line disabled:text-sub",
  /** 눌러서 실행하는 버튼. 바탕 없이 테두리를 두고, 올리면 회색이다. */
  secondary: "border border-control text-ink not-disabled:hover:bg-ink/6 disabled:border-line disabled:text-control",
  /** 회색 면 위에서 쓰는 버튼 */
  onFill: "border border-control bg-white text-ink not-disabled:hover:bg-line disabled:border-line disabled:bg-line disabled:text-sub",
  /** 검정 면 위에서 쓰는 버튼 */
  inverse: "bg-white text-ink not-disabled:hover:bg-line focus-visible:outline-white disabled:bg-line disabled:text-sub",
};
type Tone = keyof typeof tones;
type Look = { tone?: Tone; icon?: LucideIcon };

export const buttonLook = (tone: Tone, className = "") =>
  `press inline-flex min-h-12 items-center justify-center gap-2 rounded-pill px-6 text-body font-semibold max-sm:whitespace-nowrap ${tones[tone]} ${className}`;
const Icon = ({ icon: I }: { icon?: LucideIcon }) => I ? <I aria-hidden className="-ml-1 size-[18px] shrink-0" strokeWidth={2.2} /> : null;

/** 글줄이나 목록 옆에 두는 작은 실행 버튼 */
export const smallLook = "press flex min-h-11 items-center justify-center gap-1.5 rounded-pill border border-control px-4 text-label font-semibold max-sm:whitespace-nowrap hover:bg-ink/6";

export function Button({ tone = "primary", icon, className, type = "button", children, ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonLook(tone, className)} {...props}><Icon icon={icon} />{children}</button>;
}

export function ButtonLink({ tone = "primary", icon, className, children, ...props }: ComponentProps<typeof Link> & Look & { className?: string }) {
  return <Link className={buttonLook(tone, className)} {...props}><Icon icon={icon} />{children}</Link>;
}
