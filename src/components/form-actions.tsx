import type { ReactNode } from "react";

/** 입력한 것을 마치는 버튼 자리. 둘이면 너비를 똑같이 나눠 줄을 채우고(취소, 저장 순서), 하나면 오른쪽 끝에 둔다. */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-3 *:px-4 *:not-only:flex-1 *:only:min-w-36">{children}</div>;
}
