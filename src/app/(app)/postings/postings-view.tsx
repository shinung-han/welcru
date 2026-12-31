"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { formatDay } from "@/domain/dates";
import { matchApplicant } from "@/domain/matching";
import { shiftName } from "@/domain/shift-name";
import type { Posting, Workplace } from "@/domain/types";
import { setPostingClosed } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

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
  const columns = "grid grid-cols-[minmax(200px,1.6fr)_minmax(120px,1fr)_100px_80px_90px] items-center gap-3.5";

  return (
    <>
      <PageTitle
        back={{ href: "/board", label: "배치판" }}
        title={open.length ? `지금 모집 중인 공고는 ${open.length}건입니다` : "지금 모집 중인 공고가 없습니다"}
        actions={<ButtonLink icon={Plus} href="/postings/new">새 공고 쓰기</ButtonLink>}
      >
        공고마다 지원자를 나눠서 봅니다.
      </PageTitle>
      <ChoiceGroup label="공고 나누어 보기" options={TABS} value={[tab]} onPick={setTab} />
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className="min-w-[660px]">
          <div className={`${columns} border-b border-line pb-2.5 text-note text-sub`}>
            <span>공고</span><span>시간대</span><span>올린 날</span><span>지원자</span><span>상태</span>
          </div>
          {rows.map((p) => (
            <div key={p.id} className={`${columns} min-h-16 border-b border-line`}>
              <button type="button" aria-pressed={p.id === picked.id} onClick={() => setPickedId(p.id)} className={`min-h-11 text-left font-semibold underline-offset-4 ${p.id === picked.id ? "" : "underline"}`}>
                {p.name}
              </button>
              <span>{p.seats.map((s) => `${shiftName(w.shifts, s.shift)} ${s.count}`).join(", ")}</span>
              <span>{formatDay(p.postedOn)}</span>
              <span>{stepsOf(p, w)[0][1]}명</span>
              <span className={p.closedOn ? "text-sub" : ""}>{p.closedOn ? "마감" : "모집 중"}</span>
            </div>
          ))}
        </div>
      </div>
      {rows.length === 0 && <p className="text-sub">해당하는 공고가 없습니다.</p>}
      <section className="flex flex-col gap-3.5 rounded-panel bg-fill p-7">
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
          <h2 className="text-section font-bold">{picked.name}</h2>
          <span className="text-sub">
            {picked.closedOn ? `${formatDay(picked.closedOn)}에 마감했습니다` : `${formatDay(picked.postedOn)}부터 모집하고 있습니다`}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {steps.map(([k, v]) => (
            <div key={k}>
              <dt className="text-label text-sub">{k}</dt>
              <dd className="text-title font-bold">{v}명</dd>
            </div>
          ))}
        </dl>
        {!picked.result && (
          <div className="flex flex-wrap gap-2">
            <ButtonLink tone="inverse" href={`/people?posting=${picked.id}`}>이 공고의 지원자 보기</ButtonLink>
            <Button tone="inverse" onClick={() => updateWorkplace(setPostingClosed(picked.id, !picked.closedOn), { kind: "지원자", text: `${picked.name} 공고를 ${picked.closedOn ? "다시 엶" : "마감함"}` })}>
              {picked.closedOn ? "다시 열기" : "공고 마감하기"}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
