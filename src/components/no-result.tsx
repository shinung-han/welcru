import { RotateCcw, SearchX } from "lucide-react";
import { Button } from "./button";

/** 찾거나 걸러 본 결과가 없을 때 목록 자리에 두는 안내. 무엇으로 찾았는지와 푸는 방법을 가운데에 함께 보여 준다. */
export function NoResult({ title, text, onReset }: { title: string; text: string; onReset?: () => void }) {
  return (
    <div role="status" className="slide-in flex flex-col items-center gap-1 rounded-panel bg-fill px-6 py-12 text-center">
      <SearchX aria-hidden className="mb-2 size-8 text-sub" />
      <p className="text-section font-bold text-pretty">{title}</p>
      <p className="text-label text-sub">{text}</p>
      {onReset && <div className="pt-4"><Button tone="inverse" icon={RotateCcw} onClick={onReset}>조건 지우기</Button></div>}
    </div>
  );
}
