"use client";

import { CELLS, ColumnHead } from "@/components/column-head";
import { Lock, LockOpen, Megaphone, Plus, Users } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Roll } from "@/components/roll";
import { showOnPhone } from "@/state/use-phone";
import { PageTitle } from "@/components/page-title";
import { formatDay } from "@/domain/dates";
import { matchApplicant } from "@/domain/matching";
import { seatsText } from "@/domain/department";
import type { Posting, Workplace } from "@/domain/types";
import { setPostingClosed } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";

const TABS = ["전체", "모집 중", "마감"] as const;

function stepsOf(p: Posting, w: Workplace): [string, number][] {
  if (p.result) return [["지원", p.result.applied], ["조건 확인", p.result.confirmed], ["입사", p.result.hired]];
  const matches = w.applicants.filter((a) => a.postingId === p.id).map((a) => matchApplicant(a, w).status);
  const count = (s: (typeof matches)[number]) => matches.filter((m) => m === s).length;
  return [
    ["지원", matches.length],
    ["조건 확인", matches.length - count("답을 기다리는 중")],
    ["바로 배치 가능", count("바로 배치 가능")],
    ["자리 조정 필요", count("자리 조정 필요")],
  ];
}

export function PostingsView() {
  const w = useWorkplace();
  const [tab, setTab] = useState<(typeof TABS)[number]>("전체");
  const [pickedId, setPickedId] = useState(w.postings[0].id);
  const open = w.postings.filter((p) => !p.closedOn);
  const rows = w.postings.filter((p) => tab === "전체" || (tab === "모집 중") === !p.closedOn);
  const picked = w.postings.find((p) => p.id === pickedId) ?? w.postings[0];
  const steps = stepsOf(picked, w);
  const columns = "grid items-center gap-x-3.5 max-sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(170px,1.2fr)_minmax(200px,1.6fr)_100px_80px_90px]";

  return (
    <>
      <PageTitle
        back={{ href: "/board", label: "배치판" }}
        title={open.length ? `지금 모집 중인 공고는 ${open.length}건입니다` : "지금 모집 중인 공고가 없습니다"}
        actions={<ButtonLink icon={Plus} href="/postings/new">새 공고</ButtonLink>}
      >
        공고마다 지원자를 나눠서 봅니다.
      </PageTitle>
      <ChoiceGroup label="공고 나누어 보기" options={TABS} value={[tab]} onPick={setTab} />
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="sm:min-w-[660px]">
          <div className={`${columns} max-sm:hidden border-b border-line pb-2.5 text-note text-sub`}>
            <ColumnHead>공고</ColumnHead><ColumnHead>부서와 시간대</ColumnHead><ColumnHead>올린 날</ColumnHead><ColumnHead>지원자</ColumnHead><ColumnHead>상태</ColumnHead>
          </div>
          {rows.map((p) => (
            <div key={p.id} className={`${columns} min-h-16 border-b border-line py-2 max-sm:pb-3.5 ${CELLS.sm}`}>
              <button type="button" aria-pressed={p.id === picked.id} onClick={() => { setPickedId(p.id); showOnPhone("posting"); }} className={`min-h-11 font-semibold max-sm:text-left underline-offset-4 ${p.id === picked.id ? "" : "underline"}`}>
                {p.name}
              </button>
              <span className="text-balance max-sm:col-span-2 max-sm:row-start-2 max-sm:text-label">{seatsText(w, p.seats).split(", ").map((x, i, all) => <span key={x} className="max-xl:inline-block max-xl:pr-1">{x}{i < all.length - 1 && ", "}</span>)}</span>
              <span className="max-sm:row-start-3 max-sm:text-label max-sm:text-sub">{formatDay(p.postedOn)}<span className="sm:hidden">에 올림</span></span>
              <span className="max-sm:row-start-3 max-sm:text-right max-sm:text-label"><span className="sm:hidden">지원자 </span>{stepsOf(p, w)[0][1]}명</span>
              <span className={`max-sm:col-start-2 max-sm:row-start-1 max-sm:text-label ${p.closedOn ? "text-sub" : ""}`}>{p.closedOn ? "마감" : "모집 중"}</span>
            </div>
          ))}
        </div>
      </div>
      {rows.length === 0 && <p className="text-sub">해당하는 공고가 없습니다.</p>}
      <section id="posting" className="flex scroll-mt-20 flex-col gap-3.5 rounded-panel bg-fill p-7 max-sm:p-5">
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
          <SectionTitle icon={Megaphone}>{picked.name}</SectionTitle>
          <span className="text-sub">
            {picked.closedOn ? `${formatDay(picked.closedOn)}에 마감했습니다` : `${formatDay(picked.postedOn)}부터 모집하고 있습니다`}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {steps.map(([k, v]) => (
            <div key={k}>
              <dt className="text-label text-sub">{k}</dt>
              <dd className="text-title font-bold"><Roll value={v} />명</dd>
            </div>
          ))}
        </dl>
        {!picked.result && (
          <div className="flex flex-wrap gap-2">
            <ButtonLink tone="onFill" icon={Users} href={`/people?posting=${picked.id}`}>지원자 보기</ButtonLink>
            <Button tone="onFill" icon={picked.closedOn ? LockOpen : Lock} onClick={() => updateWorkplace(setPostingClosed(picked.id, !picked.closedOn), { kind: "지원자", text: `${picked.name} 공고를 ${picked.closedOn ? "다시 엶" : "마감함"}` })}>
              {picked.closedOn ? "다시 열기" : "마감"}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
