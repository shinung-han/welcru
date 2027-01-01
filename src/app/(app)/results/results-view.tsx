"use client";

import { CELLS, ColumnHead } from "@/components/column-head";
import { wantText } from "@/domain/department";
import { FileX, ShieldCheck, Sprout } from "lucide-react";
import { useState } from "react";
import { ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { showOnPhone } from "@/state/use-phone";
import { PageTitle } from "@/components/page-title";
import { SendBox } from "@/components/send-box";
import { addDays, formatDay } from "@/domain/dates";
import { toNotify, writeMessage } from "@/domain/messages";
import { PURGE_DAYS } from "@/domain/privacy";
import { draftMessage, markSent } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { Slide } from "@/components/slide";
import { Guide } from "@/components/guide";

const RESULTS = ["합격", "보류", "불합격"] as const;

export function ResultsView() {
  const w = useWorkplace();
  const all = toNotify(w);
  const [picked, setPicked] = useState<(typeof RESULTS)[number]>();
  const [lookId, setLook] = useState("");
  const result = picked && all.some((a) => a.outcome!.result === picked) ? picked : RESULTS.find((r) => all.some((a) => a.outcome!.result === r));
  const back = { href: "/people", label: "지원자" };
  const told = w.applicants.filter((a) => a.outcome?.notifiedOn).length;
  if (!result) {
    return (
      <>
        <PageTitle back={back} title={told ? "모두에게 결과를 알렸습니다" : "아직 알릴 결과가 없습니다"}>{told ? `지금까지 ${told}명에게 알렸습니다.` : "면접을 본 지원자의 결과를 정하면 여기에 모입니다."}</PageTitle>
        <div className="flex flex-wrap gap-2"><ButtonLink icon={ShieldCheck} href="/settings/privacy">지원 서류 정리</ButtonLink><ButtonLink tone="secondary" icon={Sprout} href="/joining">입사와 30일</ButtonLink></div>
      </>
    );
  }
  const list = all.filter((a) => a.outcome!.result === result);
  const look = list.find((a) => a.id === lookId) ?? list[0];
  const count = (r: string) => all.filter((a) => a.outcome!.result === r).length;
  const labels = new Map(RESULTS.filter(count).map((r) => [`${r} ${count(r)}`, r]));
  const drop = formatDay(addDays(w.today, PURGE_DAYS));

  function sent(text: string) {
    updateWorkplace((x) => {
      const y = draftMessage(look.id, "결과 안내", { text })(x);
      return markSent(y.messages.at(-1)!.id, text, stampNow())(y);
    }, { kind: "문자", text: `${look.name} 님에게 ${result} 결과를 알렸다고 표시함` });
    setLook((list[list.indexOf(look) + 1] ?? list[0]).id);
  }
  const columns = "grid items-center gap-x-3 max-sm:grid-cols-[minmax(0,1fr)_auto] sm:min-w-[440px] sm:grid-cols-[120px_1fr_1fr]";
  return (
    <>
      <PageTitle back={back} title={`결과를 알릴 사람이 ${all.length}명 남았습니다`}>보냈다고 표시하면 다음 사람이 열립니다.</PageTitle>
      <ChoiceGroup label="결과" options={[...labels.keys()]} value={[`${result} ${count(result)}`]} onPick={(l) => setPicked(labels.get(l))} />
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        <section className="flex flex-col gap-5 max-sm:order-2">
          <div className="relative overflow-x-auto overscroll-x-contain">
            <div className={`${columns} max-sm:hidden border-b border-line px-3 pb-2.5 text-note text-sub`}><ColumnHead>이름</ColumnHead><ColumnHead>다음에 연락해도 되는지</ColumnHead><ColumnHead>서류 파기 예정일</ColumnHead></div>
            <ul key={result} className="rise">
              {list.map((a) => (
                <li key={a.id} className={`${columns} relative min-h-[58px] rounded-item px-3 isolate max-sm:py-2 ${CELLS.sm} ${a.id === look.id ? "" : "hover:bg-hover"}`}>
                  {a.id === look.id && <Slide id="result" className="-z-10 rounded-item bg-fill" />}
                  <button type="button" aria-pressed={a.id === look.id} onClick={() => { setLook(a.id); showOnPhone("send"); }} className="min-h-11 font-semibold max-sm:row-span-2 max-sm:text-left before:absolute before:inset-0">{a.name}<span className="block text-note font-normal text-sub">{wantText(w, a).replace(" 가능", "")}</span></button>
                  <span className="max-sm:text-right max-sm:text-label"><span className="sm:hidden">{result === "합격" ? "" : "다시 연락: "}</span>{result === "합격" ? "입사 준비로 이어짐" : a.keepConsent ? "6개월 동안 괜찮음" : "원하지 않음"}</span>
                  <span className={`text-sub max-sm:text-right max-sm:text-note ${result === "합격" ? "max-sm:hidden" : ""}`}><span className="sm:hidden">서류 파기 </span>{result === "합격" ? "해당 없음" : drop}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section id="send" className="flex scroll-mt-20 flex-col gap-6">
          <SendBox key={look.id} name={look.name} phone={look.phone} about={{ a: look, kind: "결과 안내" }} text={writeMessage("결과 안내", look, w)} onSent={sent} />
          <Guide fold="무엇을 남기고 지우나요?" items={[
            { icon: FileX, text: "지원서와 첨부 서류는 모두 지웁니다." },
            { icon: ShieldCheck, text: "다시 연락해도 된다고 답한 사람만 이름, 연락처, 면접 기록을 6개월 동안 남깁니다." },
          ]} />
        </section>
      </div>
    </>
  );
}
