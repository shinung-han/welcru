"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { addDays, formatDay } from "@/domain/dates";
import { toNotify, writeMessage } from "@/domain/messages";
import { PURGE_DAYS } from "@/domain/privacy";
import { draftMessage, sendMessages } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

const RESULTS = ["합격", "보류", "불합격"] as const;

export function ResultsView() {
  const w = useWorkplace();
  const all = toNotify(w);
  const [picked, setPicked] = useState<(typeof RESULTS)[number]>();
  const [off, setOff] = useState<string[]>([]);
  const [lookId, setLook] = useState("");
  const result = picked && all.some((a) => a.outcome!.result === picked) ? picked : RESULTS.find((r) => all.some((a) => a.outcome!.result === r));
  const back = { href: "/people", label: "지원자" };
  const told = w.applicants.filter((a) => a.outcome?.notifiedOn).length;
  if (!result) {
    return (
      <>
        <PageTitle back={back} title={told ? "모두에게 결과를 알렸습니다" : "아직 알릴 결과가 없습니다"}>{told ? `지금까지 ${told}명에게 알렸습니다.` : "면접을 본 지원자의 결과를 정하면 여기에 모입니다."}</PageTitle>
        <div className="flex flex-wrap gap-2"><ButtonLink href="/settings/privacy">지원 서류 정리 보기</ButtonLink><ButtonLink tone="secondary" href="/joining">입사와 30일 보기</ButtonLink></div>
      </>
    );
  }
  const list = all.filter((a) => a.outcome!.result === result);
  const going = list.filter((a) => !off.includes(a.id));
  const look = list.find((a) => a.id === lookId) ?? list[0];
  const count = (r: string) => all.filter((a) => a.outcome!.result === r).length;
  const labels = new Map(RESULTS.filter(count).map((r) => [`${r} ${count(r)}`, r]));
  const drop = formatDay(addDays(w.today, PURGE_DAYS));

  function send() {
    const ids = going.map((a) => a.id);
    updateWorkplace((x) => {
      const drafted = ids.reduce((y, id) => draftMessage(id, "결과 안내")(y), x);
      return sendMessages(drafted.messages.filter((m) => !m.sentAt && m.kind === "결과 안내" && ids.includes(m.applicantId)).map((m) => m.id), stampNow())(drafted);
    }, { kind: "문자", text: `${going.length}명에게 ${result} 결과를 알림`, final: true });
  }
  const columns = "grid min-w-[520px] grid-cols-[28px_100px_1fr_1fr] items-center gap-3";
  return (
    <>
      <PageTitle back={back} title={`결과를 알릴 사람이 ${all.length}명 남았습니다`}>면접에 와 준 모든 사람에게 결과를 알립니다.</PageTitle>
      <ChoiceGroup label="결과" options={[...labels.keys()]} value={[`${result} ${count(result)}`]} onPick={(l) => setPicked(labels.get(l))} />
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-5">
          <div className="relative overflow-x-auto overscroll-x-contain">
            <div className={`${columns} border-b border-line px-3 pb-2.5 text-note text-sub`}><span /><span>이름</span><span>다음에 연락해도 되는지</span><span>서류 파기 예정일</span></div>
            <ul key={result} className="rise">
              {list.map((a) => (
                <li key={a.id} className={`${columns} min-h-[58px] rounded-item px-3 ${a.id === look.id ? "bg-fill" : ""}`}>
                  <input type="checkbox" aria-label={`${a.name} 님에게 보내기`} checked={!off.includes(a.id)} onChange={() => setOff(off.includes(a.id) ? off.filter((x) => x !== a.id) : [...off, a.id])} className="size-5 accent-ink" />
                  <button type="button" aria-pressed={a.id === look.id} onClick={() => setLook(a.id)} className="min-h-11 text-left font-semibold">{a.name}</button>
                  <span>{result === "합격" ? "입사 준비로 이어짐" : a.keepConsent ? "6개월 동안 괜찮음" : "원하지 않음"}</span>
                  <span className="text-sub">{result === "합격" ? "해당 없음" : drop}</span>
                </li>
              ))}
            </ul>
          </div>
          <div><Button icon={Send} disabled={!going.length} onClick={send}>{going.length ? `${going.length}명에게 보내기` : "보낼 사람을 골라 주세요"}</Button></div>
        </section>
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2.5">
            <h2 className="text-label font-semibold">{look.name} 님에게 보낼 문자</h2>
            <p key={look.id} className="slide-in rounded-item bg-fill px-6 py-5">{writeMessage("결과 안내", look, w)}</p>
          </div>
          <div>
            <h2 className="text-label font-semibold">무엇을 남기고 지우나요?</h2>
            <p className="text-label text-sub">지원서와 첨부 서류는 모두 지웁니다. 다시 연락해도 된다고 답한 사람만 이름, 연락처, 면접 기록을 6개월 동안 남깁니다.</p>
          </div>
        </section>
      </div>
    </>
  );
}
