import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

const tones = {
  /** 화면에서 가장 중요한 행동 하나 */
  primary: "bg-ink text-white not-disabled:hover:bg-ink-hover disabled:bg-line disabled:text-sub",
  /** 평소에는 바탕이 없고, 올리면 회색이다. */
  secondary: "text-ink not-disabled:hover:bg-ink/6 disabled:text-control",
  /** 검정 면이나 회색 면 위에서 쓰는 버튼 */
  inverse: "bg-white text-ink not-disabled:hover:bg-line focus-visible:outline-white disabled:bg-line disabled:text-sub",
};
type Tone = keyof typeof tones;
type Look = { tone?: Tone; icon?: LucideIcon };

export const buttonLook = (tone: Tone, className = "") =>
  `press inline-flex min-h-12 items-center justify-center gap-2 rounded-pill px-6 text-body font-semibold ${tones[tone]} ${className}`;
const Icon = ({ icon: I }: { icon?: LucideIcon }) => I ? <I aria-hidden className="-ml-1 size-[18px] shrink-0" strokeWidth={2.2} /> : null;

export function Button({ tone = "primary", icon, className, type = "button", children, ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonLook(tone, className)} {...props}><Icon icon={icon} />{children}</button>;
}

export function ButtonLink({ tone = "primary", icon, className, children, ...props }: ComponentProps<typeof Link> & Look & { className?: string }) {
  return <Link className={buttonLook(tone, className)} {...props}><Icon icon={icon} />{children}</Link>;
}
