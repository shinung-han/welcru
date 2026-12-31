"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { advanceTo } from "@/data/story";
import { updateWorkplace, useDemoOrNull } from "@/state/store";

const REPORT_DAY = "2027-01-29";
const SCENES = [
  { href: "/board", title: "빈자리 6명 확인하기", text: "정원 100명인 현장에서 어느 시간대가 비었는지 봅니다" },
  { href: "/match/applicant-1", title: "근무자를 옮겨 지원자 자리 만들기", text: "옮기고 싶어 하던 근무자에게 묻고, 동의를 받아 승인합니다" },
  { href: "/interview/applicant-10?example=memo", title: "면접 메모에서 나이 이야기 빼기", text: "\"젊어서 빨리 배울 것 같음\"은 평가 이유로 저장되지 않습니다" },
  { href: "/report", title: "2주 뒤 주간 보고 보기", text: "1월 29일로 날짜를 넘겨 빈자리가 어떻게 채워졌는지 봅니다" },
];

/** 처음 온 사람이 3분 동안 볼 네 장면 */
export function QuickTour() {
  const w = useDemoOrNull()?.workplace;
  const router = useRouter();
  if (!w) return null;
  const moved = w.today !== "2027-01-14";
  const row = "press group grid min-h-[76px] w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-4 border-b border-white/15 py-3 text-left last:border-0";
  return (
    <section className="flex flex-col gap-3 rounded-panel bg-ink px-7 pt-7 pb-4 text-white">
      <div>
        <h2 className="text-title font-bold">3분만 본다면</h2>
        <p className="text-on-ink-sub">{moved ? "이미 날짜를 넘겼습니다. 처음부터 보려면 맨 아래에서 처음 상태로 되돌려 주세요." : "이 네 장면을 순서대로 눌러 보세요. 위쪽의 '체험 안내'로 언제든 돌아옵니다."}</p>
      </div>
      <ol>
        {SCENES.map((s, i) => {
          const inside = (
            <>
              <span className="flex size-9 items-center justify-center rounded-pill bg-white/12 font-bold">{i + 1}</span>
              <span><strong className="font-semibold">{s.title}</strong><span className="block text-label text-on-ink-sub">{s.text}</span></span>
              <ArrowRight aria-hidden className="size-5 text-on-ink-sub transition-transform group-hover:translate-x-1" />
            </>
          );
          return (
            <li key={s.href}>
              {s.href === "/report"
                ? <button type="button" className={row} onClick={() => { if (w.today < REPORT_DAY) updateWorkplace(advanceTo(REPORT_DAY)); router.push(s.href); }}>{inside}</button>
                : <Link href={s.href} className={row}>{inside}</Link>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
