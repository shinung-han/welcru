"use client";

import { withRo } from "@/domain/josa";
import { Clock, MessageSquare, X as Cross } from "lucide-react";
import { useState } from "react";
import { formatSlot, openSlots } from "@/domain/interview";
import { findUnfair } from "@/domain/memo";
import { waitingFor, writeMessage } from "@/domain/messages";
import type { Mode } from "@/domain/next-step";
import type { Applicant, Workplace } from "@/domain/types";
import { decline, draftMessage, editMessage, forEach, markSent, proposeInterview, type Change } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { Button, ButtonLink } from "./button";
import { CheckBox } from "./check-box";
import { ChoiceGroup } from "./choice-group";
import { InterviewReply } from "./interview-reply";
import { Modal } from "./modal";
import { SendBox } from "./send-box";
import { SlotPicker } from "./slot-picker";

const LABELS: Record<Mode, string> = { 질문: "질문 문자", 면접: "면접 제안", 문자: "문자 보내기", 보류: "보류", 불합격: "불합격" };
const REASONS = {
  보류: ["지금은 맞는 자리가 없음", "다른 지원자를 먼저 만나 볼 예정"],
  불합격: ["가능한 시간이 맞지 않음", "출근이 어려움", "연락이 되지 않음", "공고의 근무 조건과 다름"],
};
/** 이 일을 할 수 있는 사람인지 */
const fits = (a: Applicant, mode: Mode) =>
  !a.outcome && !a.erased && (mode === "면접" ? !a.interview : mode === "질문" ? !a.answers : true);

/** 지원자 한 명이나 여러 명을 처리하는 창. 목록과 지원자 화면에서 함께 쓴다. */
export function ActDialog({ ids, mode: first, onClose, onDone }: { ids: string[]; mode: Mode; onClose: () => void; onDone?: () => void }) {
  const w = useWorkplace();
  const [mode, setMode] = useState(first);
  const [ready, setReady] = useState("");
  const people = w.applicants.filter((a) => ids.includes(a.id));
  const one = people.length === 1 ? people[0] : null;
  const finish = () => { onDone?.(); onClose(); };
  if (!people.length) return null;
  if (ready) {
    return (
      <Modal title={ready} onClose={finish}>
        <p className="text-sub">한 명씩 열어 내 휴대폰으로 보내고, 보냈다고 표시합니다. 나중에 보내도 오늘 할 일에 남아 있습니다.</p>
        <div className="flex flex-wrap gap-2"><ButtonLink icon={MessageSquare} href="/messages">문자 보내러 가기</ButtonLink><Button tone="secondary" onClick={finish}>나중에 보내기</Button></div>
      </Modal>
    );
  }
  const waiting = one && waitingFor(w, one.id);
  const modes = (["질문", "면접", "문자", "보류", "불합격"] as const).filter((m) =>
    m === mode || (m === "문자" ? waiting : m === "질문" ? people.some((a) => fits(a, m)) : m === "면접" ? !one || (!one.outcome && one.interview?.attended === undefined) : people.some((a) => fits(a, m))));
  const list = people.filter((a) => fits(a, mode));
  return (
    <Modal title={one ? `${one.name} 님을 어떻게 할까요?` : `${people.length}명을 한꺼번에 처리합니다`} onClose={onClose}>
      {modes.length > 1 && <ChoiceGroup label="할 일" options={modes.map((m) => (m === "면접" && one?.interview ? "면접 답" : LABELS[m]))} value={[mode === "면접" && one?.interview ? "면접 답" : LABELS[mode]]} onPick={(l) => setMode(modes.find((m) => LABELS[m] === l) ?? "면접")} />}
      {!one && list.length < people.length && <p className="text-label text-sub">이미 끝낸 사람을 빼면 {list.length}명입니다.</p>}
      {mode === "문자" && one && waiting && (
        <SendBox key={waiting.id} name={one.name} phone={one.phone} text={waiting.text}
          onText={(t) => updateWorkplace(editMessage(waiting.id, t))}
          onSent={(t) => { updateWorkplace(markSent(waiting.id, t, stampNow()), { kind: "문자", text: `${one.name} 님에게 문자를 보냈다고 표시함` }); finish(); }} />
      )}
      {mode === "질문" && (one ? <AskOne a={one} w={w} onDone={finish} /> : (
        <>
          <p>일할 수 있는 시간, 주말, 시작일 같은 조건 여섯 가지를 문자로 묻습니다. 문구는 이름만 다르게 준비합니다.</p>
          <div><Button icon={MessageSquare} disabled={!list.length} onClick={() => {
            updateWorkplace(forEach(list, (a) => draftMessage(a.id, "답 부탁")), { kind: "지원자", text: `${list.length}명에게 보낼 질문 문자를 준비함` });
            setReady(`${list.length}명에게 보낼 질문 문자를 준비했습니다`);
          }}>{list.length}명의 문구 준비하기</Button></div>
        </>
      ))}
      {mode === "면접" && (one
        ? one.interview ? <InterviewReply a={one} w={w} onDone={finish} /> : (
          <>
            {!one.answers && <p className="text-sub">아직 근무 조건을 모릅니다. 먼저 질문하지 않고 바로 만나도 됩니다.</p>}
            <SlotPicker w={w} label="시간을 고르면 제안 문자를 준비합니다" onPick={(s) => {
              updateWorkplace(proposeInterview(one.id, s), { kind: "지원자", text: `${one.name} 님의 면접을 ${formatSlot(s)}로 잡고 문자를 준비함` });
              setMode("문자");
            }} />
          </>
        )
        : <InterviewMany list={list} w={w} onDone={setReady} />)}
      {(mode === "보류" || mode === "불합격") && <Decline key={mode} list={list} result={mode} onDone={finish} />}
    </Modal>
  );
}

function AskOne({ a, w, onDone }: { a: Applicant; w: Workplace; onDone: () => void }) {
  const draft = w.messages.find((m) => m.applicantId === a.id && !m.sentAt && m.kind === "답 부탁");
  const [text, setText] = useState(draft?.text ?? writeMessage("답 부탁", a, w));
  const withDraft = (body: string): Change => draftMessage(a.id, "답 부탁", { text: body });
  return (
    <SendBox name={a.name} phone={a.phone} text={text} onText={setText}
      onSent={(t) => {
        updateWorkplace((x) => {
          const y = withDraft(t)(x);
          return markSent(y.messages.at(-1)!.id, t, stampNow())(y);
        }, { kind: "문자", text: `${a.name} 님에게 질문 문자를 보냈다고 표시함` });
        onDone();
      }}>
      <Button tone="secondary" icon={Clock} onClick={() => { updateWorkplace(withDraft(text), { kind: "문자", text: `${a.name} 님에게 보낼 질문 문자를 준비함` }); onDone(); }}>나중에 보내기</Button>
    </SendBox>
  );
}

function InterviewMany({ list, w, onDone }: { list: Applicant[]; w: Workplace; onDone: (title: string) => void }) {
  const slots = openSlots(w, list.length);
  const going = list.slice(0, slots.length);
  return (
    <>
      <p>비어 있는 면접 시간을 앞에서부터 한 명씩 잡습니다. 시간은 나중에 바꿀 수 있습니다.</p>
      <ul className="max-h-[34vh] overflow-y-auto rounded-item bg-fill px-5 py-2 [scrollbar-width:thin]">
        {going.map((a, i) => <li key={a.id} className="flex min-h-10 items-center justify-between gap-3"><strong className="font-semibold">{a.name}</strong><span>{formatSlot(slots[i])}</span></li>)}
      </ul>
      {going.length < list.length && <p className="text-label text-signal">2주 안에 빈 시간이 {slots.length}개뿐이라 {list.length - going.length}명은 빠집니다. 설정에서 면접 시간을 더 열 수 있습니다.</p>}
      <div><Button icon={MessageSquare} disabled={!going.length} onClick={() => {
        updateWorkplace(forEach(going.map((a, i) => ({ a, slot: slots[i] })), ({ a, slot }) => proposeInterview(a.id, slot)), { kind: "지원자", text: `${going.length}명의 면접 시간을 잡고 문자를 준비함` });
        onDone(`${going.length}명에게 보낼 면접 문자를 준비했습니다`);
      }}>{going.length}명의 시간 잡고 문구 준비하기</Button></div>
    </>
  );
}

function Decline({ list, result, onDone }: { list: Applicant[]; result: "보류" | "불합격"; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [tell, setTell] = useState(false);
  const unfair = findUnfair(reason).length > 0;
  // 면접을 본 사람의 결과는 "결과 알리기"에서 빠짐없이 알린다.
  const early = list.filter((a) => !a.interview?.attended);
  function save() {
    const stamp = stampNow();
    updateWorkplace((x) => {
      const y = forEach(list, (a) => decline(a.id, result, reason.trim(), stamp))(x);
      return tell ? forEach(early, (a) => draftMessage(a.id, "결과 안내"))(y) : y;
    }, { kind: "결정", text: `${list.length === 1 ? `${list[0].name} 님을` : `${list.length}명을`} ${withRo(result)} 정함` });
    onDone();
  }
  return (
    <>
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">이유를 남겨 주세요</h3>
        <ChoiceGroup label="자주 쓰는 이유" options={REASONS[result]} value={[reason]} onPick={setReason} />
        <textarea aria-label={`${result} 이유`} value={reason} rows={2} maxLength={300} placeholder="직접 적어도 됩니다" onChange={(e) => setReason(e.target.value)} className="w-full rounded-input border border-control bg-white p-4 text-body" />
        {unfair && <p className="text-label text-signal">나이, 외모, 가족, 건강처럼 일과 관계없는 이유는 적을 수 없습니다.</p>}
      </div>
      {early.length > 0 && <CheckBox checked={tell} onChange={setTell}>결과를 알리는 문자도 준비하기</CheckBox>}
      <div><Button icon={result === "보류" ? Clock : Cross} disabled={!list.length || !reason.trim() || unfair} onClick={save}>{list.length > 1 ? `${list.length}명을 ${withRo(result)} 정하기` : `${withRo(result)} 정하기`}</Button></div>
      <p className="text-note text-sub">잘못 눌렀다면 바로 아래에 뜨는 알림이나 설정의 변경 기록에서 되돌릴 수 있습니다. 지원자 화면에서 다시 검토할 수도 있습니다.</p>
    </>
  );
}
