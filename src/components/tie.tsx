import { Fragment, type ReactNode } from "react";

/** 띄어 쓰지만 한 덩어리로 읽는 말. "1월 11일", "오전 10시 30분", "김가온 님", "볼 수 있습니다", "다음 주" */
const TOGETHER = /(\d+월 \d+일\S*(?: [월화수목금토일]요일\S*)?|(?:오전|오후) \d+시(?: \d+분)?\S*|[^\s.,]+ 님\S*|\S{1,4} 수 [있없]\S*|(?:이번|다음|지난) 주\S*|\d+일 안에|한 가지\S*|퇴사 예정\S*|[^\s(]+\([^)\s]*\)[^\s,.]+|[^\s,.]+ [A-Z](?![A-Za-z])\S*(?: \d+명\S*)?)/;

/** 글에서 한 덩어리로 읽는 말이 휴대폰과 아이패드에서 두 줄로 갈라지지 않게 한다. */
export const tie = (text: string): ReactNode[] =>
  text.split(TOGETHER).map((part, i) => (i % 2 ? <span key={i} className="max-xl:whitespace-nowrap">{part}</span> : part));

/** 글과 수를 이어 붙인 다음 tie를 한다. 글이 아닌 것은 그대로 둔다. */
export function Tie({ children }: { children: ReactNode }) {
  const out: ReactNode[] = [];
  let text = "";
  const flush = () => { if (text) out.push(<Fragment key={out.length}>{tie(text)}</Fragment>); text = ""; };
  for (const part of Array.isArray(children) ? children : [children]) {
    if (typeof part === "string" || typeof part === "number") text += part;
    else if (part && typeof part === "object") { flush(); out.push(<Fragment key={out.length}>{part}</Fragment>); }
  }
  flush();
  return out;
}
