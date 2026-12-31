"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { PhoneButton, PhoneFacts, PhoneTitle } from "@/components/phone-frame";
import { addDays } from "@/domain/dates";
import { formatSlot, openSlots, type Slot } from "@/domain/interview";
import { PLACE } from "@/domain/messages";
import { answerInterview } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

export function InterviewReply({ id }: { id: string }) {
  const w = useWorkplace();
  const [step, setStep] = useState<"ask" | "change" | "done" | "sure">("ask");
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.interview || a.erased || a.interview.attended !== undefined) return <PhoneTitle title="지금은 답할 내용이 없습니다" help="면접이 끝났거나 주소가 잘못되었습니다." />;
  const i = a.interview;
  const tomorrow = i.on === addDays(w.today, 1);
  const answer = (x: "참석" | "지원 취소" | Slot) => {
    const what = typeof x === "object" ? `면접을 ${formatSlot(x)}로 옮김` : x === "참석" ? "면접에 온다고 답함" : "지원을 취소함";
    updateWorkplace(answerInterview(a.id, x, stampNow("본인")), { kind: "지원자", text: `${a.name} 님이 ${what}`, who: "본인이 휴대폰에서 답함", final: true });
    setStep("done");
  };
  const cancelled = a.outcome?.result === "지원 취소";
  const view = step === "done" || (step === "ask" && cancelled) ? "done" : step;
  const title = {
    ask: tomorrow ? "내일 면접에 오실 수 있나요?" : "면접에 오실 수 있나요?", change: "언제가 괜찮으세요?", sure: "지원을 취소할까요?",
    done: cancelled ? "지원을 취소했습니다" : "그때 뵙겠습니다",
  }[view];
  const help = {
    ask: `${a.name} 님, 시간과 장소를 확인해 주세요.`, change: "지금 비어 있는 시간입니다.", sure: "잡아 둔 면접 시간도 함께 취소됩니다.",
    done: cancelled ? "알려 주셔서 감사합니다. 마음이 바뀌면 다시 답해 주세요." : `${formatSlot(i)}, ${PLACE}로 오시면 됩니다.`,
  }[view];
  return (
    <div className="flex flex-1 flex-col"><AnimatePresence mode="wait" initial={false}>
      <motion.div key={view} initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -28 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col gap-6">
        <span className="flex min-h-11 items-center text-label text-sub">
          {view === "change" || view === "sure" ? <button type="button" className="min-h-11 pr-3 font-medium text-ink" onClick={() => setStep("ask")}>이전</button> : w.name}
        </span>
        <PhoneTitle title={title} help={help} />
        {view === "ask" && (
          <>
            <PhoneFacts items={[["시간", formatSlot(i)], ["장소", PLACE], ["걸리는 시간", "20분 정도"]]} />
            <div className="mt-auto flex flex-col gap-2.5">
              <PhoneButton onClick={() => answer("참석")}>갈 수 있어요</PhoneButton>
              <PhoneButton kind="light" onClick={() => setStep("change")}>시간을 바꾸고 싶어요</PhoneButton>
              <PhoneButton kind="plain" onClick={() => setStep("sure")}>지원을 취소할게요</PhoneButton>
            </div>
          </>
        )}
        {view === "change" && (
          <div className="rise flex flex-col gap-2.5">
            {openSlots(w, 5).map((s) => <button key={`${s.on}${s.at}`} type="button" onClick={() => answer(s)} className="press min-h-[62px] rounded-item bg-fill px-5 text-left text-[17px] font-semibold">{formatSlot(s)}</button>)}
          </div>
        )}
        {view === "sure" && (
          <div className="mt-auto flex flex-col gap-2.5"><PhoneButton onClick={() => answer("지원 취소")}>네, 취소할게요</PhoneButton><PhoneButton kind="light" onClick={() => setStep("ask")}>아니요</PhoneButton></div>
        )}
        {view === "done" && <div className="mt-auto"><PhoneButton kind="light" onClick={() => { if (cancelled) answer("참석"); setStep("ask"); }}>{cancelled ? "다시 지원할게요" : "답 바꾸기"}</PhoneButton></div>}
      </motion.div>
    </AnimatePresence></div>
  );
}
