"use client";

import { deptName } from "@/domain/department";
import { Phone, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { CallForm } from "@/components/call-form";
import { PageTitle } from "@/components/page-title";
import { unclearItems } from "@/domain/matching";
import { shiftsWithHours } from "@/domain/shift-name";
import { useWorkplace } from "@/state/store";

export function CallView({ id }: { id: string }) {
  const w = useWorkplace();
  const router = useRouter();
  const a = w.applicants.find((x) => x.id === id);
  const back = { href: "/today", label: "오늘 할 일" };
  if (!a) return <PageTitle back={back} title="지원자를 찾을 수 없습니다" />;
  const n = unclearItems(a).length;
  if (!n) {
    return (
      <>
        <PageTitle back={back} title={`${a.name} 님에게 더 물어볼 것이 없습니다`}>필요한 답을 모두 확인했습니다.</PageTitle>
        <div><ButtonLink icon={UserRound} href={`/people/${a.id}`}>지원자 정보</ButtonLink></div>
      </>
    );
  }
  return (
    <>
      <PageTitle back={back} title={`${a.name} 님에게 ${n === 1 ? "한" : "두"} 가지만 물어보면 됩니다`}>
        {a.answers && `${deptName(w.departments, a.dept)}에 지원했고 ${shiftsWithHours(w.shifts, a.answers.shifts)} 근무가 가능합니다. `}답이 없거나 서로 다른 사람에게만 통화를 권합니다.
      </PageTitle>
      <a href={`tel:${a.phone}`} className="press flex min-h-14 items-center gap-3 self-start rounded-pill bg-fill py-2 pr-6 pl-2.5 font-semibold hover:bg-line">
        <span className="flex size-10 items-center justify-center rounded-pill bg-ink text-white"><Phone aria-hidden className="size-[18px]" /></span>{a.phone}
      </a>
      <CallForm a={a} w={w} onSaved={() => router.push("/today")} />
    </>
  );
}
