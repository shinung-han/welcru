"use client";

import { ChevronLeft, Phone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CallForm } from "@/components/call-form";
import { PhoneTitle } from "@/components/phone-frame";
import { unclearItems } from "@/domain/matching";
import { shiftsWithHours } from "@/domain/shift-name";
import { useWorkplace } from "@/state/store";

export function ManagerCall({ id }: { id: string }) {
  const w = useWorkplace();
  const router = useRouter();
  const a = w.applicants.find((x) => x.id === id);
  const n = a ? unclearItems(a).length : 0;
  return (
    <div className="flex flex-1 flex-col gap-6">
      <Link href="/phone/today" className="-my-2 flex min-h-11 items-center gap-0.5 self-start text-label text-sub"><ChevronLeft aria-hidden className="-ml-1 size-[18px]" />오늘 할 일</Link>
      {!a || !n ? <PhoneTitle title="더 물어볼 것이 없습니다" help="필요한 답을 모두 확인했습니다." /> : (
        <>
          <PhoneTitle title={`${a.name} 님에게 ${n === 1 ? "한" : "두"} 가지만 물어보세요`} help={`${shiftsWithHours(w.shifts, a.answers!.shifts)} 근무가 가능한 지원자입니다.`} />
          <a href={`tel:${a.phone}`} className="press flex h-14 shrink-0 items-center justify-center gap-2 rounded-pill bg-ink text-[17px] font-semibold text-white"><Phone aria-hidden className="size-5" />전화 걸기</a>
          <CallForm a={a} w={w} onSaved={() => router.push("/phone/today")} />
        </>
      )}
    </div>
  );
}
