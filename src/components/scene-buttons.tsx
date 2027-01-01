"use client";

import { FastForward } from "lucide-react";
import { useRouter } from "next/navigation";
import { nextScene, SCENES, advanceTo } from "@/data/story";
import { formatDay, formatDayFull } from "@/domain/dates";
import { updateWorkplace, useDemoOrNull } from "@/state/store";
import { Button } from "./button";

const GO: Record<string, string> = { "2027-01-22": "/results", "2027-01-29": "/report", "2027-02-08": "/joining" };

/** 가상 날짜를 다음 장면으로 넘긴다. */
export function SceneButtons() {
  const w = useDemoOrNull()?.workplace;
  const router = useRouter();
  if (!w) return null;
  const next = nextScene(w);
  return (
    <div className="flex flex-col items-start gap-5">
      <ol className="w-full">
        {[{ to: "2027-01-14", title: "면접을 준비하는 날", text: "빈자리 6명, 지원자 50명에서 시작합니다" }, ...SCENES].map((s) => {
          const now = s.to === w.today;
          const passed = s.to < w.today;
          return (
            <li key={s.to} aria-current={now ? "date" : undefined} className="relative grid grid-cols-[20px_92px_minmax(0,1fr)] gap-x-3 pb-4 max-sm:grid-cols-[20px_minmax(0,1fr)] max-sm:*:last:col-start-2 last:pb-0 before:absolute before:top-3 before:bottom-[-12px] before:left-[6.5px] before:w-px before:bg-control last:before:hidden">
              <span aria-hidden className={`relative mt-1.5 size-3.5 rounded-pill border-2 transition-colors ${now ? "border-ink bg-signal-dot" : passed ? "border-ink bg-ink" : "border-control bg-fill"}`} />
              <span className={now ? "font-semibold" : "text-sub"}>{formatDay(s.to)}</span>
              <span><span className="font-semibold">{s.title}</span><span className="block text-note text-sub">{s.text}</span></span>
            </li>
          );
        })}
      </ol>
      {next
        ? <Button tone="onFill" icon={FastForward} onClick={() => { updateWorkplace(advanceTo(next.to)); router.push(GO[next.to]); }}>{formatDayFull(next.to)}로 이동</Button>
        : <p className="text-sub">마지막 장면입니다. 처음 상태로 되돌리면 1월 14일부터 다시 볼 수 있습니다.</p>}
    </div>
  );
}
