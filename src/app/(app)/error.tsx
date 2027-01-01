"use client";

import { RefreshCw, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/button";
import { resetDemo } from "@/state/store";

export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col items-start gap-4 px-6 pt-16">
      <h1 className="text-[28px] font-bold sm:text-page">화면을 여는 중에 문제가 생겼습니다</h1>
      <p className="text-sub">다시 열어도 같다면 처음 상태로 되돌려 주세요. 그동안 바꾼 가상 기록은 지워집니다.</p>
      <div className="flex flex-wrap gap-2">
        <Button icon={RefreshCw} onClick={retry}>다시 열기</Button>
        <Button tone="secondary" icon={RotateCcw} onClick={() => { resetDemo(); retry(); }}>초기화</Button>
      </div>
    </main>
  );
}
