"use client";

import { useState } from "react";
import { PhoneButton, PhoneFacts, PhoneTitle } from "@/components/phone-frame";
import { formatHours } from "@/domain/dates";
import { shiftName } from "@/domain/shift-name";
import type { SwapCase } from "@/domain/types";
import { answerMove } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

const DONE: Record<Exclude<SwapCase["status"], "묻는 중" | "완료">, [string, string]> = {
  동의: ["알려 주셔서 감사합니다", "관리자가 승인하면 옮기는 날짜를 다시 알려 드립니다. 그전까지는 지금처럼 일하시면 됩니다."],
  "상담 원함": ["부소장이 연락드리겠습니다", "근무 시작 전에 전화드리겠습니다. 정해진 것은 아직 없습니다."],
  거절: ["지금 자리를 그대로 두겠습니다", "답은 이동 희망에만 반영하고, 다른 일에는 쓰지 않습니다."],
  승인: ["이동이 승인되었습니다", "새 직원의 입사가 정해지면 옮기는 날짜를 알려 드립니다. 그전까지는 지금처럼 일하시면 됩니다."],
};

export function MoveView({ id }: { id: string }) {
  const w = useWorkplace();
  const [again, setAgain] = useState(false);
  const c = w.swaps.find((s) => s.id === decodeURIComponent(id));
  const staff = w.staff.find((p) => p.id === c?.staffId);
  const shift = (sid: string) => w.shifts.find((s) => s.id === sid);
  const from = c && shift(c.from);
  const to = c && shift(c.to);
  if (!c || c.status === "완료" || !staff || !from || !to) return <PhoneTitle title="지금은 답할 내용이 없습니다" help="물어본 내용이 취소되었거나 이미 끝났습니다." />;

  if (c.status !== "묻는 중" && !again) {
    const [title, help] = DONE[c.status];
    return (
      <div className="flex flex-1 flex-col gap-6">
        <PhoneTitle title={title} help={help} />
        {c.status !== "승인" && <div className="mt-auto"><PhoneButton kind="light" onClick={() => setAgain(true)}>답 바꾸기</PhoneButton></div>}
      </div>
    );
  }
  const answer = (status: "동의" | "상담 원함" | "거절") => { updateWorkplace(answerMove(c.id, status), { kind: "배치", text: `${staff.name} 님이 이동 질문에 답함: ${status}`, who: "본인이 휴대폰에서 답함", final: true }); setAgain(false); };
  return (
    <div className="flex flex-1 flex-col gap-6">
      <span className="flex min-h-11 items-center text-label text-sub">{w.name}</span>
      <PhoneTitle
        title={`${shiftName(w.shifts, c.to)}로 옮기고 싶은 마음은 그대로인가요?`}
        help={`${staff.name} 님이 전에 말씀해 주신 내용입니다. 답하셔도 바로 옮겨지지 않습니다.`}
      />
      <PhoneFacts items={[["지금", `${from.name}, ${formatHours(from)}`], ["옮기면", `${to.name}, ${formatHours(to)}`], ["시작", "새 직원이 입사한 뒤"]]} />
      <div className="mt-auto flex flex-col gap-2.5">
        <PhoneButton onClick={() => answer("동의")}>네, 옮기고 싶어요</PhoneButton>
        <PhoneButton kind="light" onClick={() => answer("상담 원함")}>먼저 이야기하고 싶어요</PhoneButton>
        <PhoneButton kind="plain" onClick={() => answer("거절")}>지금 자리에 있을게요</PhoneButton>
      </div>
    </div>
  );
}
