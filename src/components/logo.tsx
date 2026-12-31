/**
 * Welcru 로고. 나란한 두 자리가 W를 이루고, 채워진 사람 옆으로 새 사람이 들어온다.
 * 주황 점은 빈자리에 오는 사람이라는 뜻으로만 쓴다.
 */
export function LogoMark({ className = "size-7", animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={`${className} ${animated ? "logo-in" : ""}`}>
      <path d="M4 14v3.5a6 6 0 0 0 12 0V14" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" pathLength={1} className="logo-seat" />
      <path d="M16 14v3.5a6 6 0 0 0 12 0V14" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" pathLength={1} className="logo-seat" />
      <circle cx="10" cy="9.4" r="3.1" fill="currentColor" className="logo-person" />
      <circle cx="22" cy="9.4" r="3.1" className="logo-new fill-signal-dot" />
    </svg>
  );
}
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold ${className}`}>
      <LogoMark /><span className="text-[19px] tracking-[-0.03em]">Welcru</span>
    </span>
  );
}
