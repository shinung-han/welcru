"use client";

import { ChevronRight, History, IdCard, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { findPeople, type FoundPerson } from "@/domain/find-people";
import { useWorkplace } from "@/state/store";
import { FinderDialog, FinderInput } from "./finder-dialog";
import { SectionTitle } from "./section-title";

const GROUPS = { 직원: IdCard, 지원자: Users, "지난 지원자": History };
/** 한 번에 그리는 사람 수. 더 있으면 더 적어 달라고 알린다. */
const SHOWN = 30;

/** 위쪽 메뉴의 검색. 모르는 번호로 연락이 왔을 때도 누구인지 찾아 그 사람의 화면으로 간다. */
export function FindPeople({ className, children }: { className: string; children: ReactNode }) {
  return <FinderDialog label="직원과 지원자 찾기" className={className} button={children}>{(close) => <Finder onClose={close} />}</FinderDialog>;
}

function Finder({ onClose }: { onClose: () => void }) {
  const w = useWorkplace();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const found = useMemo(() => findPeople(w, query), [w, query]);
  const groups = [...Map.groupBy(found.slice(0, SHOWN), (p) => p.group)];
  const only = found.length === 1 ? found[0].href : undefined;
  const short = /^[\d\s-]{1,}$/.test(query) && query.replace(/\D/g, "").length < 3;
  return (
    <>
      <FinderInput label="이름이나 전화번호" placeholder="이름이나 전화번호 뒷자리" value={query} onChange={setQuery} onClose={onClose} onEnter={() => { if (only) { router.push(only); onClose(); } }} />
      <p role="status" className="text-note text-sub">
        {!query.trim() ? "직원과 지원자를 함께 찾습니다. 모르는 번호로 연락이 왔다면 뒷자리 네 개를 적어 보세요."
          : short ? "번호는 세 자리부터 찾습니다."
            : !found.length ? "찾는 사람이 없습니다. 지우기로 한 지원자의 정보는 남아 있지 않습니다."
              : `${found.length}명을 찾았습니다.${found.length > SHOWN ? ` 앞의 ${SHOWN}명만 보이니 조금 더 적어 주세요.` : only ? " 엔터를 누르면 바로 열립니다." : ""}`}
      </p>
      <div className="-mx-3.5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 [scrollbar-gutter:stable] [scrollbar-width:thin]">
        {groups.map(([group, people]) => (
          <section key={group} className="pb-5">
            <SectionTitle icon={GROUPS[group]} className="pb-1">{group}</SectionTitle>
            <ul>{people.map((p) => <li key={p.key} className="border-b border-line"><Row p={p} onGo={onClose} /></li>)}</ul>
          </section>
        ))}
      </div>
    </>
  );
}

function Row({ p, onGo }: { p: FoundPerson; onGo: () => void }) {
  const look = "grid min-h-16 grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-3 py-2";
  const inner = <><span className="min-w-0"><strong className="block font-semibold">{p.name}</strong><span className="block text-label text-sub">{p.about}</span></span><span className="text-label">{p.phone || "연락처 없음"}</span></>;
  return p.href ? <Link href={p.href} onClick={onGo} className={`${look} row-hover`}>{inner}<ChevronRight aria-hidden className="size-4 text-control" /></Link> : <div className={look}>{inner}</div>;
}
