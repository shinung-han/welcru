/** 사진 대신 이름 끝 두 글자를 쓴다. */
export function Avatar({ name, className = "size-9 text-[13px]" }: { name: string; className?: string }) {
  return <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-pill bg-ink font-semibold text-white ${className}`}>{name.slice(-2)}</span>;
}
