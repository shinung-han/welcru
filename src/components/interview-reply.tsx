"use client";

import { CalendarCheck, CalendarX } from "lucide-react";
import { formatSlot } from "@/domain/interview";
import type { Applicant, Workplace } from "@/domain/types";
import { answerInterview } from "@/state/actions";
import { stampNow, updateWorkplace } from "@/state/store";
import { Button } from "./button";
import { SlotPicker } from "./slot-picker";

export const REPLY_TEXT = { 참석: "온다고 답했습니다.", 기다림: "답장을 기다리고 있습니다.", "보내기 전": "문자를 아직 보내지 않았습니다." };

/** 지원자가 문자나 전화로 한 말을 관리자가 적는다. */
export function InterviewReply({ a, w, onDone }: { a: Applicant; w: Workplace; onDone?: () => void }) {
  if (!a.interview) return null;
  const save = (answer: Parameters<typeof answerInterview>[1], text: string) => {
    updateWorkplace(answerInterview(a.id, answer, stampNow()), { kind: "지원자", text: `${a.name} 님${text}` });
    onDone?.();
  };
  return (
    <div className="flex flex-col gap-4">
      <p>{formatSlot(a.interview)}. {REPLY_TEXT[a.interview.reply]}</p>
      <div className="flex flex-wrap gap-2">
        {a.interview.reply !== "참석" && <Button icon={CalendarCheck} onClick={() => save("참석", "이 면접에 온다고 답함")}>온다고 함</Button>}
        <Button tone="secondary" icon={CalendarX} onClick={() => save("지원 취소", "이 지원을 취소함")}>지원을 취소함</Button>
      </div>
      <SlotPicker w={w} label="다른 시간으로 바꾸자고 했다면 정한 시간을 고릅니다" onPick={(s) => save(s, `의 면접을 ${formatSlot(s)}로 옮김`)} />
    </div>
  );
}
