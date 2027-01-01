"use client";

import { CELLS, ColumnHead } from "@/components/column-head";
import { ShieldCheck, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button, smallLook } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { formatDay } from "@/domain/dates";
import { keepRows, type KeepRow } from "@/domain/privacy";
import { eraseApplicant, erasePast } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";

const TABS = ["전체", "7일 안에 지울 기록", "동의한 기록"] as const;

export function PrivacyView() {
  const w = useWorkplace();
  const [tab, setTab] = useState<(typeof TABS)[number]>("전체");
  const [asking, setAsking] = useState("");
  const all = keepRows(w);
  const soon = all.filter((r) => r.soon).length;
  const list = all.filter((r) => tab === "전체" || (tab === "동의한 기록" ? r.type === "past" : r.soon));
  const erase = (r: KeepRow) => {
    updateWorkplace(r.type === "past" ? erasePast(r.id) : eraseApplicant(r.id), { kind: "지원자", text: "지원 정보 1건을 지움", final: true });
    setAsking("");
  };
  const columns = "grid items-center gap-x-3.5 max-sm:grid-cols-[minmax(0,1fr)_auto] sm:max-lg:gap-x-2.5 sm:max-lg:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_76px_172px] sm:max-lg:text-label lg:min-w-[760px] lg:grid-cols-[90px_minmax(150px,1fr)_minmax(200px,1.4fr)_130px_170px]";
  return (
    <>
      <PageTitle title={soon ? `7일 안에 지울 기록이 ${soon}건 있습니다` : "7일 안에 지울 기록이 없습니다"} actions={<ChoiceGroup label="나누어 보기" options={TABS} value={[tab]} onPick={setTab} />}>
        정한 날이 되면 자동으로 지웁니다. 지원자가 부탁하면 바로 지울 수 있습니다.
      </PageTitle>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <div className={`${columns} max-sm:hidden border-b border-line pb-2.5 text-note text-sub`}><ColumnHead>이름</ColumnHead><ColumnHead>지우는 것</ColumnHead><ColumnHead>이유</ColumnHead><ColumnHead>지우는 날</ColumnHead><span /></div>
        <ul>
          <AnimatePresence initial={false}>
            {list.map((r) => (
              <motion.li key={`${r.type}${r.id}`} layout="position" exit={{ opacity: 0, x: -30 }} className={`${columns} min-h-[62px] border-b border-line max-sm:py-3 ${CELLS.sm}`}>
                <strong className="font-semibold">{r.name}</strong><span className="max-sm:col-span-2 max-sm:row-start-2 max-sm:text-label">{r.what}</span><span className="text-sub max-sm:row-start-3 max-sm:text-label">{r.why}</span>
                <span className={`max-sm:col-start-2 max-sm:row-start-1 max-sm:text-label ${r.soon ? "text-signal" : ""}`}>{formatDay(r.on)}<span className="sm:hidden">에 지움</span></span>
                {asking === r.id
                  ? <span className="flex justify-end gap-1.5"><button type="button" onClick={() => erase(r)} className="press flex min-h-11 items-center gap-1.5 rounded-pill bg-ink px-4 text-label font-semibold text-white"><Trash2 aria-hidden className="size-4" />삭제</button><button type="button" onClick={() => setAsking("")} className={smallLook}><X aria-hidden className="size-4" />취소</button></span>
                  : <span className="text-right"><Button tone="secondary" icon={Trash2} className="min-h-11 text-label max-sm:px-4" onClick={() => setAsking(r.id)}>삭제</Button></span>}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {!list.length && <p className="py-5 text-sub">해당하는 기록이 없습니다.</p>}
      </div>
      <section className="rounded-panel bg-fill px-7 py-6 max-sm:p-5">
        <SectionTitle icon={ShieldCheck} className="pb-1">무엇을 얼마나 두나요?</SectionTitle>
        <Facts items={[
          { label: "지원서와 서류", value: "결과를 알린 뒤 7일 안에 지웁니다." },
          { label: "면접 기록", value: "이름, 연락처와 함께 본인이 동의한 경우에만 6개월 동안 둡니다. 다시 지원하면 이 기록을 찾습니다." },
          { label: "동의 안 함", value: "모두 지우므로 다시 지원해도 알 수 없습니다. 지원자 수를 세는 값만 남습니다." },
        ]} />
      </section>
    </>
  );
}
