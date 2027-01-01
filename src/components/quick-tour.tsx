"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { advanceTo } from "@/data/story";
import { saesol } from "@/data/saesol";
import { updateWorkplace, useDemoOrNull } from "@/state/store";
import { Button } from "./button";
import { Modal } from "./modal";

const REPORT_DAY = "2027-01-29";
const SCENES = [
  { href: "/match/applicant-1", title: "빈자리에 맞게 사람 배치하기", text: "지원자가 일할 수 있는 시간에 자리가 없습니다. 옮기고 싶어 하는 근무자를 찾아 자리를 만듭니다." },
  { href: "/reply/applicant-40", title: "문자 답장을 AI로 정리하기", text: "제각각인 답장을 근무 조건으로 나눕니다. 애매한 답은 비워 두고 사람이 확인합니다." },
  { href: "/report", title: "2주 뒤 결과 보기", text: "1월 29일로 넘어가 빈자리가 얼마나 채워졌는지 주간 보고로 봅니다." },
];

/** 처음 온 사람에게 보여 줄 세 장면. 마지막 장면은 가상 날짜를 넘긴다. */
export function TourScenes() {
  const w = useDemoOrNull()?.workplace;
  const router = useRouter();
  if (!w) return null;
  const row = "press group grid min-h-[84px] w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-3 text-left row-hover";
  return (
    <div>
      <ol className="border-t border-line">
        {SCENES.map((s, i) => {
          const inside = (
            <>
              <span className="flex size-9 items-center justify-center rounded-pill bg-ink font-bold text-white">{i + 1}</span>
              <span><strong className="font-semibold">{s.title}</strong><span className="block text-label text-pretty text-sub">{s.text}</span></span>
              <ArrowRight aria-hidden className="size-5 text-sub transition-transform group-hover:translate-x-1" />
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
      {w.today !== saesol.today && <p className="pt-3 text-label text-sub">이미 날짜를 넘겼습니다. 체험 안내 맨 아래의 초기화를 누르면 처음부터 볼 수 있습니다.</p>}
    </div>
  );
}

/** "바로 체험하기"로 들어왔을 때 배치판 위에 한 번 뜨는 창 */
export function FirstGuide() {
  const open = useSearchParams().has("guide");
  const router = useRouter();
  if (!open) return null;
  const close = () => router.replace("/board", { scroll: false });
  return (
    <Modal title="3분이면 핵심을 볼 수 있습니다" onClose={close}>
      <p className="-mt-3 text-sub">마음에 드는 장면부터 눌러 보세요. 이 안내는 <span className="max-sm:hidden">오른쪽 위 계정 메뉴</span><span className="sm:hidden">아래 더보기</span>의 &ldquo;체험 안내&rdquo;에서 다시 볼 수 있습니다.</p>
      <TourScenes />
      <Button tone="secondary" className="self-center" onClick={close}>혼자 둘러보기</Button>
    </Modal>
  );
}
