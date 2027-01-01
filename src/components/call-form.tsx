"use client";

import { CircleHelp, MessageSquare, Save } from "lucide-react";
import { useState } from "react";
import { addDays, formatDay } from "@/domain/dates";
import { unclearItems } from "@/domain/matching";
import { writeMessage } from "@/domain/messages";
import type { Answers, Applicant, Workplace } from "@/domain/types";
import { draftMessage, saveCall } from "@/state/actions";
import { stampNow, updateWorkplace } from "@/state/store";
import { Button } from "./button";
import { ChoiceGroup } from "./choice-group";
import { MemoField } from "./memo-field";
import { SectionTitle } from "./section-title";
import { FormActions } from "./form-actions";

const AGAIN = "다시 전화";

/** 비어 있는 답만 묻는다. PC와 관리자 휴대폰에서 함께 쓴다. */
export function CallForm({ a, w, onSaved }: { a: Applicant; w: Workplace; onSaved: () => void }) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [memo, setMemo] = useState("");
  const items = unclearItems(a);
  const starts: Record<string, string> = { "바로": w.today, "2주 안에": addDays(w.today, 14), "한 달 안에": w.startBy, "한 달 뒤부터": addDays(w.startBy, 1) };
  const asks = items.map((item) => item === "주말"
    ? { item, q: "주말에 어느 정도 일할 수 있나요?", why: "문자로 받은 답과 지원서에 적은 내용이 서로 다릅니다.", options: ["매주 가능", "격주 가능", "평일만"] }
    : { item, q: "언제부터 일할 수 있나요?", why: "시작 가능한 날짜를 답하지 않았습니다.", options: Object.keys(starts) });
  const ready = asks.every((x) => picked[x.item]);

  function save() {
    const patch: Partial<Answers> = {};
    if (picked["주말"] && picked["주말"] !== AGAIN) patch.weekend = picked["주말"].split(" ")[0] as Answers["weekend"];
    if (picked["시작일"] && picked["시작일"] !== AGAIN) patch.canStartOn = starts[picked["시작일"]];
    const facts = asks.map((x) => `${x.item} ${picked[x.item]}`).join(", ");
    updateWorkplace(saveCall(a.id, patch, [facts, memo.trim()].filter(Boolean).join(". "), stampNow()), { kind: "지원자", text: `${a.name} 님과 통화한 내용을 기록함` });
    onSaved();
  }
  function leaveText() {
    updateWorkplace(draftMessage(a.id, "통화 부탁", { text: writeMessage("통화 부탁", a, w) }), { kind: "문자", text: `${a.name} 님에게 통화를 부탁하는 문자를 준비함` });
    onSaved();
  }
  return (
    <div className="flex flex-col gap-8">
      {asks.map((x) => (
        <section key={x.item} className="flex flex-col gap-3">
          <div>
            <SectionTitle icon={CircleHelp}>{x.q}</SectionTitle>
            <p className="text-label text-sub">{x.why}</p>
          </div>
          <ChoiceGroup form label={x.q} options={[...x.options, AGAIN]} value={[picked[x.item] ?? ""]} onPick={(v) => setPicked({ ...picked, [x.item]: v })} />
          {x.item === "시작일" && picked["시작일"] && picked["시작일"] !== AGAIN && <p className="text-note text-sub">{formatDay(starts[picked["시작일"]])}부터로 기록합니다.</p>}
        </section>
      ))}
      <MemoField label="통화 메모" value={memo} onChange={setMemo} rows={3} placeholder="궁금해한 점이나 따로 알려 준 내용을 적어 주세요" />
      <FormActions>
        <Button tone="secondary" icon={MessageSquare} onClick={leaveText}>부재중 문자</Button>
        <Button icon={Save} disabled={!ready} onClick={save}>저장</Button>
      </FormActions>
      <p className="text-note text-sub">통화는 녹음하지 않습니다. 고른 답과 적은 메모만 남깁니다.</p>
    </div>
  );
}
