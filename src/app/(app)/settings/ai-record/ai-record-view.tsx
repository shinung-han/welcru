"use client";

import { ArrowRight, Copy, EyeOff, PhoneCall, SpellCheck, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Guide } from "@/components/guide";
import { PageTitle } from "@/components/page-title";
import { SectionTitle } from "@/components/section-title";
import { fixesText, fixGroups, leftEmpty } from "@/domain/ai-record";
import { formatDay } from "@/domain/dates";
import { dropFix } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

const WRONG = "틀리게 채움";
const LEFT = "비워 둠";

export function AiRecordView() {
  const { aiReads: reads } = useWorkplace();
  const [tab, setTab] = useState<typeof WRONG | typeof LEFT>(WRONG);
  const [copied, setCopied] = useState<"" | "됨" | "안 됨">("");
  const groups = fixGroups(reads, tab === LEFT);
  const wrong = reads.filter((r) => r.fixes.some((x) => !leftEmpty(x))).length;
  const any = reads.some((r) => r.fixes.length);
  async function copy() {
    try { await navigator.clipboard.writeText(fixesText(reads)); setCopied("됨"); } catch { setCopied("안 됨"); }
  }
  return (
    <>
      <PageTitle title={reads.length ? `AI가 읽은 답장 ${reads.length}건 중 ${wrong}건을 바로잡았습니다` : "아직 AI가 읽은 답장이 없습니다"}>
        받은 답을 적을 때 AI가 채운 값을 고쳐 저장하면 여기에 모입니다. 많이 고친 항목이 먼저 나옵니다.
      </PageTitle>
      {any && <ChoiceGroup label="나누어 보기" options={[WRONG, LEFT] as const} value={[tab]} onPick={setTab} />}
      {any && !groups.length && <p className="text-sub">{tab === WRONG ? "AI가 틀리게 채운 값은 없습니다." : "AI가 비워 둔 칸을 채운 기록은 없습니다."}</p>}
      {groups.map((g) => (
        <section key={`${tab}${g.field}`} className="rise flex flex-col">
          <SectionTitle icon={SpellCheck} className="pb-2">{g.field} {g.list.length}번</SectionTitle>
          <ul className="border-t border-line">
            <AnimatePresence initial={false}>
              {g.list.map(({ id, on, fix }) => (
                <motion.li key={id} layout="position" exit={{ opacity: 0, x: -30 }} className="flex items-center gap-3 border-b border-line py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2"><span className="text-sub">{fix.ai}</span><ArrowRight aria-label="고친 값" className="size-4 shrink-0 text-sub" /><strong className="font-semibold">{fix.person}</strong></p>
                    <p className="text-note break-words text-sub">{formatDay(on)}, {fix.said ? `답장: "${fix.said}"` : "답장의 말은 남아 있지 않음"}</p>
                  </div>
                  <button type="button" aria-label={`${g.field} ${fix.person} 기록 빼기`} onClick={() => updateWorkplace(dropFix(id, g.field), { kind: "지원자", text: "AI가 틀린 기록 1건을 뺌" })} className="press flex size-11 shrink-0 items-center justify-center rounded-pill text-sub hover:bg-ink/6"><X aria-hidden className="size-[18px]" /></button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
      {any && (
        <div className="flex flex-wrap items-center gap-3">
          <Button tone="secondary" icon={Copy} onClick={copy}>모두 복사</Button>
          <p role="status" className={`text-label ${copied === "안 됨" ? "text-signal" : "text-sub"}`}>{copied === "됨" ? "복사했습니다. AI의 지시문을 고칠 때 붙여 넣으세요." : copied === "안 됨" ? "복사하지 못했습니다. 브라우저에서 복사를 허용해 주세요." : ""}</p>
        </div>
      )}
      <Guide items={[
        { icon: EyeOff, text: "답장 전체는 옮기지 않습니다. 고친 항목에 해당하는 말만 60자까지 남기고 지원자 이름, 전화번호, 메일 주소는 가립니다." },
        { icon: Trash2, text: "답장의 말은 지원자 정보를 지울 때 함께 지웁니다. 늦어도 6개월 뒤에는 지웁니다. 그 뒤에는 무엇을 무엇으로 고쳤는지만 남습니다." },
        { icon: PhoneCall, text: "전화로 새로 들은 내용이라 고쳤다면 AI가 틀린 것이 아닙니다. 줄 끝의 X를 눌러 빼 주세요." },
      ]} />
    </>
  );
}
