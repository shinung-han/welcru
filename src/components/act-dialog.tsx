"use client";

import { withRo } from "@/domain/josa";
import { BellOff, CalendarX, Clock, FileX, ListChecks, ListTodo, MessageSquare, PenLine, Trash2, Undo2, UserRound, X as Cross } from "lucide-react";
import { useState } from "react";
import { addDays, formatClock, formatDayFull } from "@/domain/dates";
import { findUnfair } from "@/domain/memo";
import { basicMessage, messageLabel, valuesOf, waitingFor, writeMessage } from "@/domain/messages";
import type { Mode } from "@/domain/next-step";
import type { Applicant, Workplace } from "@/domain/types";
import { canRemove, decline, draftMessage, editMessage, forEach, markSent, removeApplicants, type Change } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { Button, ButtonLink } from "./button";
import { CheckBox } from "./check-box";
import { ChoiceGroup } from "./choice-group";
import { DateInput } from "./date-input";
import { PlanInterview, PlanMany, RecordReply, remakeInterviewText } from "./interview-panels";
import { Modal } from "./modal";
import { SendBox } from "./send-box";
import { inputLook } from "./text-field";
import { FormActions } from "./form-actions";
import { Guide } from "./guide";
import { fill, holesIn, templatesFor } from "@/domain/templates";

const REASONS = {
  보류: ["지금은 맞는 자리가 없음", "다른 지원자를 먼저 만나 볼 예정"],
  불합격: ["가능한 시간이 맞지 않음", "출근이 어려움", "연락이 되지 않음", "공고의 근무 조건과 다름"],
};
/** 이 일을 할 수 있는 사람인지 */
export const fits = (a: Applicant, mode: Mode, w: Workplace) => mode === "삭제" ? canRemove(a, w) :
  !a.outcome && !a.erased && (mode === "면접" ? !a.interview : mode === "질문" ? !a.answers : true);

const titleOf = (mode: Mode, one: Applicant | null, n: number) => {
  const who = one ? `${one.name} 님` : `${n}명`;
  switch (mode) {
    case "면접": return one?.interview ? `${who}의 면접 일정 바꾸기` : `${who}에게 면접 제안하기`;
    case "답": return `${who}의 면접 답 기록하기`;
    case "질문": return `${who}에게 근무 조건 묻기`;
    case "문자": return `${who}에게 문자 보내기`;
    case "보류": return `${who} 보류하기`;
    case "삭제": return `${who} 삭제하기`;
    case "불합격": return `${who} 불합격으로 정하기`;
  }
};

/** 지원자 한 명이나 여러 명을 처리하는 창. 창 하나는 한 가지 일만 한다. 목록과 지원자 화면에서 함께 쓴다. */
export function ActDialog({ ids, mode: first, onClose, onDone }: { ids: string[]; mode: Mode; onClose: () => void; onDone?: () => void }) {
  const w = useWorkplace();
  const [mode, setMode] = useState(first);
  const [ready, setReady] = useState("");
  const [heard, setHeard] = useState(false);
  const people = w.applicants.filter((a) => ids.includes(a.id));
  const one = people.length === 1 ? people[0] : null;
  const saved = templatesFor(w, messageLabel("답 부탁"));
  const [textId, setTextId] = useState(() => saved.find((t) => t.first)?.id ?? "");
  const chosen = saved.find((t) => t.id === textId);
  /** 채울 수 없는 자리가 있는 사람에게는 기본 문구를 쓴다. */
  const textFor = (a: Applicant) => {
    const text = chosen && fill(chosen.text, valuesOf(a, w));
    return text && !holesIn(text).length ? text : basicMessage("답 부탁", a, w);
  };
  const finish = () => { onDone?.(); onClose(); };
  if (!people.length) return null;
  if (ready) {
    return (
      <Modal title={ready} onClose={finish}>
        <p className="text-sub">한 명씩 열어 내 휴대폰으로 보낸 뒤 보냈다고 표시합니다. 나중에 보내도 오늘 할 일에 남아 있습니다.</p>
        <FormActions><Button tone="secondary" icon={Clock} onClick={finish}>나중에</Button><ButtonLink icon={MessageSquare} href="/messages">문자 보내기</ButtonLink></FormActions>
      </Modal>
    );
  }
  const waiting = one && waitingFor(w, one.id);
  const list = people.filter((a) => fits(a, mode, w));
  const unsent = one?.interview?.reply === "보내기 전" && !heard;
  // 보내기 전에는 답을 묻지 않고 문자부터 보여 준다.
  const text = waiting && (mode === "문자" || (mode === "답" && unsent)) ? waiting : null;
  return (
    <Modal key={mode} title={titleOf(mode === "답" && unsent ? "문자" : mode, one, list.length)} wide={mode === "면접" || (mode === "답" && !unsent)} onClose={onClose}>
      {!one && list.length < people.length && mode !== "삭제" && <p className="text-label text-sub">고른 {people.length}명 중 이미 끝냈거나 진행 중인 사람을 뺐습니다.</p>}
      {text && one && (
        <>
          {one.interview && text.kind.startsWith("면접") && (
            <p className="flex flex-wrap items-center justify-between gap-x-3 rounded-item bg-fill px-5 py-2">
              <span className="font-semibold">{formatDayFull(one.interview.on)} {formatClock(one.interview.at)}</span>
              <button type="button" onClick={() => setMode("면접")} className="min-h-11 text-label underline">일정 변경</button>
            </p>
          )}
          <SendBox key={text.id} name={one.name} phone={one.phone} text={text.text} about={{ a: one, kind: text.kind }}
            onText={(t) => updateWorkplace(editMessage(text.id, t))}
            onSent={(t) => { updateWorkplace(markSent(text.id, t, stampNow()), { kind: "문자", text: `${one.name} 님에게 ${messageLabel(text.kind)} 문자를 보냈다고 표시함` }); finish(); }} />
          {one.interview?.reply === "보내기 전" && <button type="button" onClick={() => { setHeard(true); setMode("답"); }} className="min-h-11 self-start text-label text-sub underline">전화로 이미 답을 들었어요</button>}
        </>
      )}
      {mode === "답" && !text && one?.interview && (unsent
        ? <FormActions><Button tone="secondary" icon={PenLine} onClick={() => setHeard(true)}>답 바로 기록</Button><Button icon={MessageSquare} onClick={() => remakeInterviewText(one)}>문자 준비</Button></FormActions>
        : <RecordReply a={one} w={w} onDone={finish} onMessage={() => setMode("문자")} />)}
      {mode === "질문" && (one ? <AskOne a={one} w={w} onDone={finish} /> : (
        <>
          <Guide items={[
            { icon: ListChecks, text: "일할 수 있는 시간, 주말, 시작일 같은 근무 조건을 묻는 문자입니다." },
            { icon: UserRound, text: "한 사람에 하나씩 이름을 넣은 문자를 준비합니다. 보낼 때는 한 명씩 확인합니다." },
          ]} />
          <label className="flex flex-col gap-1.5 text-label text-sub">문구
            <select value={textId} onChange={(e) => setTextId(e.target.value)} className={inputLook}>
              <option value="">기본 문구</option>
              {saved.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <p className="max-h-52 overflow-y-auto overscroll-contain rounded-item border border-line px-5 py-4 text-label whitespace-pre-line">{list[0] && textFor(list[0])}</p>
          <FormActions><Button icon={MessageSquare} disabled={!list.length} onClick={() => {
            updateWorkplace(forEach(list, (a) => draftMessage(a.id, "답 부탁", { text: textFor(a) })), { kind: "지원자", text: `${list.length}명에게 보낼 질문 문자를 준비함` });
            setReady(`${list.length}명에게 보낼 질문 문자를 준비했습니다`);
          }}>{list.length}명 문자 준비</Button></FormActions>
        </>
      ))}
      {mode === "면접" && (one
        ? <PlanInterview key={one.interview ? "move" : "new"} a={one} w={w} onDone={() => setMode("문자")} />
        : <PlanMany list={list} w={w} onDone={setReady} />)}
      {mode === "삭제" && <Remove list={list} kept={people.filter((a) => !list.includes(a))} onDone={finish} />}
      {(mode === "보류" || mode === "불합격") && <Decline list={list} result={mode} today={w.today} onDone={(tell) => {
        if (!tell) finish();
        else if (one) setMode("문자");
        else setReady(`${withRo(mode)} 정하고 안내 문자 ${tell}건을 준비했습니다`);
      }} />}
    </Modal>
  );
}

function AskOne({ a, w, onDone }: { a: Applicant; w: Workplace; onDone: () => void }) {
  const draft = w.messages.find((m) => m.applicantId === a.id && !m.sentAt && m.kind === "답 부탁");
  const [text, setText] = useState(draft?.text ?? writeMessage("답 부탁", a, w));
  const withDraft = (body: string): Change => draftMessage(a.id, "답 부탁", { text: body });
  return (
    <SendBox name={a.name} phone={a.phone} text={text} about={{ a, kind: "답 부탁" }} onText={setText}
      onSent={(t) => {
        updateWorkplace((x) => {
          const y = withDraft(t)(x);
          return markSent(y.messages.at(-1)!.id, t, stampNow())(y);
        }, { kind: "문자", text: `${a.name} 님에게 질문 문자를 보냈다고 표시함` });
        onDone();
      }}>
      <Button tone="onFill" icon={Clock} onClick={() => { updateWorkplace(withDraft(text), { kind: "문자", text: `${a.name} 님에게 보낼 질문 문자를 준비함` }); onDone(); }}>나중에</Button>
    </SendBox>
  );
}

/** 잘못 올린 사람을 지운다. 채용 결과로 남길 사람은 불합격으로 정한다. */
function Remove({ list, kept, onDone }: { list: Applicant[]; kept: Applicant[]; onDone: () => void }) {
  const who = list.length === 1 ? `${list[0].name} 님` : `${list.length}명`;
  return (
    <>
      <Guide items={[
        { icon: FileX, text: "잘못 올렸거나 두 번 올린 사람을 지울 때 씁니다. 지원서와 답, 문자, 면접 기록이 함께 지워지고 지원자 수에서도 빠집니다." },
        { icon: Cross, text: "뽑지 않기로 한 사람은 지우지 말고 불합격으로 정하세요. 그래야 결과와 이유가 남습니다." },
        { icon: Undo2, text: "바로 뒤에 뜨는 알림이나 변경 기록에서 되돌릴 수 있습니다." },
      ]} />
      {list.length > 1 && <p className="max-h-32 overflow-y-auto overscroll-contain text-label">{list.map((a) => a.name).join(", ")}</p>}
      {kept.length > 0 && <p className="text-label text-signal">{kept.map((a) => a.name).join(", ")} 님은 합격해 입사를 준비하거나 직원이 되어 지우지 않습니다.</p>}
      <FormActions>
        <Button tone="secondary" icon={Cross} onClick={onDone}>취소</Button>
        <Button icon={Trash2} disabled={!list.length} onClick={() => { updateWorkplace(removeApplicants(list.map((a) => a.id)), { kind: "지원자", text: `${who}을 지원자에서 삭제함` }); onDone(); }}>{list.length > 1 ? `${who} 삭제` : "삭제"}</Button>
      </FormActions>
    </>
  );
}

const AGAIN = { "1주 뒤": 7, "2주 뒤": 14, "한 달 뒤": 30 } as const;

function Decline({ list, result, today, onDone }: { list: Applicant[]; result: "보류" | "불합격"; today: string; onDone: (told: number) => void }) {
  const hold = result === "보류";
  const [reason, setReason] = useState("");
  const [again, setAgain] = useState("");
  const [tell, setTell] = useState(!hold);
  const unfair = findUnfair(reason).length > 0;
  // 면접을 본 사람의 결과는 "결과 안내"에서 빠짐없이 알린다.
  const early = list.filter((a) => !a.interview?.attended);
  const told = tell ? early.length : 0;
  const who = list.length === 1 ? "" : `${list.length}명 `;
  function save() {
    const stamp = stampNow();
    updateWorkplace((x) => {
      const y = forEach(list, (a) => decline(a.id, result, reason.trim(), stamp, again || undefined))(x);
      return told ? forEach(early, (a) => draftMessage(a.id, "결과 안내"))(y) : y;
    }, { kind: "결정", text: `${list.length === 1 ? `${list[0].name} 님을` : `${list.length}명을`} ${withRo(result)} 정함` });
    onDone(told);
  }
  return (
    <>
      <Guide items={hold
        ? [{ icon: Clock, text: "지금은 자리가 없지만 나중에 다시 볼 사람입니다." }, { icon: ListTodo, text: "정한 날이 되면 오늘 할 일에 나옵니다." }, { icon: Undo2, text: "잘못 눌러도 변경 기록에서 되돌릴 수 있습니다." }]
        : [{ icon: CalendarX, text: "이번 채용에서 더 진행하지 않습니다. 잡힌 면접 시간은 비웁니다." }, { icon: BellOff, text: "적은 이유는 지원자에게 보내지 않습니다." }, { icon: Undo2, text: "잘못 눌러도 변경 기록에서 되돌릴 수 있습니다." }]} />
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">{hold ? "보류하는 이유" : "불합격 이유"}</h3>
        <ChoiceGroup form label="자주 쓰는 이유" options={REASONS[result]} value={[reason]} onPick={setReason} />
        <textarea aria-label={`${result} 이유`} value={reason} rows={2} maxLength={300} placeholder="직접 적어도 됩니다." onChange={(e) => setReason(e.target.value)} className="w-full rounded-input border border-control bg-white p-4 text-body" />
        {unfair && <p className="text-label text-signal">나이, 외모, 가족, 건강처럼 일과 관계없는 이유는 적을 수 없습니다.</p>}
      </div>
      {hold && (
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold">다시 볼 날</h3>
          <div className="flex flex-wrap gap-2">
            <ChoiceGroup form label="다시 볼 날" options={["정하지 않음", ...Object.keys(AGAIN)]} value={[again === "" ? "정하지 않음" : Object.entries(AGAIN).find(([, n]) => addDays(today, n) === again)?.[0] ?? ""]} onPick={(k) => setAgain(k in AGAIN ? addDays(today, AGAIN[k as keyof typeof AGAIN]) : "")} />
            <DateInput aria-label="다시 볼 날짜" min={today} value={again} onDate={setAgain} className={inputLook} />
          </div>
          {again && <p className="text-note text-sub">다시 볼 날이 지나고 7일 뒤까지 지원 정보를 지우지 않고 둡니다.</p>}
        </div>
      )}
      {early.length > 0 && <CheckBox checked={tell} onChange={setTell}>결과를 알리는 문자 문구도 만들기</CheckBox>}
      {early.length < list.length && <p className="text-label text-sub">면접을 본 사람에게는 &ldquo;결과 안내&rdquo;에서 따로 알립니다.</p>}
      <FormActions><Button icon={hold ? Clock : Cross} disabled={!list.length || !reason.trim() || unfair} onClick={save}>{who}{result}</Button></FormActions>
    </>
  );
}
