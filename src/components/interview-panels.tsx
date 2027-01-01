"use client";

import { BellOff, CalendarCheck, CalendarClock, CalendarX, MessageSquare } from "lucide-react";
import { useState } from "react";
import { addDays, addMonths, formatClock, formatDay, formatDayFull, mondayOf } from "@/domain/dates";
import { clashesWith, formatSlot, openSlots, type Slot } from "@/domain/interview";
import { withRo } from "@/domain/josa";
import type { Applicant, Workplace } from "@/domain/types";
import { answerInterview, draftMessage, forEach, moveInterview, postponeInterview, proposeInterview } from "@/state/actions";
import { stampNow, updateWorkplace } from "@/state/store";
import { Button } from "./button";
import { CheckBox } from "./check-box";
import { ChoiceGroup } from "./choice-group";
import { DateInput } from "./date-input";
import { MonthGrid } from "./month-grid";
import { SchedulePicker } from "./schedule-picker";
import { inputLook } from "./text-field";
import { SectionTitle } from "./section-title";
import { FormActions } from "./form-actions";
import { Guide } from "./guide";

const whenText = (s: Slot) => `${formatDayFull(s.on)} ${formatClock(s.at)}`;
/** 지금 잡힌 면접이 어떤 상태인지 한 문장으로 */
export const interviewState = (a: Applicant) => {
  const i = a.interview!;
  return i.reply === "참석" ? "온다고 답했습니다." : i.reply === "보내기 전" ? "아직 문자를 보내지 않았습니다." : i.silentOn ? `${formatDay(i.silentOn)}까지 답이 없었습니다.` : "답장을 기다리고 있습니다.";
};

/** 한 사람의 면접 일정을 잡거나 바꾼다. 정하면 문자 문구가 준비된다. */
export function PlanInterview({ a, w, asked = false, onDone }: { a: Applicant; w: Workplace; asked?: boolean; onDone: () => void }) {
  const [slot, setSlot] = useState<Slot | null>(null);
  const [agreed, setAgreed] = useState(asked);
  const now = a.interview;
  const clash = slot ? clashesWith(w, slot, a.id).length > 0 : false;
  function save() {
    if (!slot) return;
    if (now) updateWorkplace(moveInterview(a.id, slot, agreed, stampNow()), { kind: "지원자", text: `${a.name} 님의 면접을 ${withRo(formatSlot(slot))} 바꾸고 문자를 준비함` });
    else updateWorkplace(proposeInterview(a.id, slot), { kind: "지원자", text: `${a.name} 님의 면접을 ${withRo(formatSlot(slot))} 잡고 문자를 준비함` });
    onDone();
  }
  return (
    <>
      {now && <p>지금 일정은 {whenText(now)}입니다.</p>}
      {a.later && <p className="rounded-item bg-fill px-5 py-3.5">일정을 바꾸고 싶다고 했습니다: {a.later.wish}{a.later.before && `. 원래 일정은 ${formatDay(a.later.before.slice(0, 10))}이었습니다`}</p>}
      <SchedulePicker w={w} a={a} from={[now?.on, a.later?.from].find((d) => d && d > w.today)} value={slot} onChange={setSlot} />
      {now && <CheckBox checked={agreed} onChange={setAgreed}>지원자와 이 시간으로 이미 이야기했습니다</CheckBox>}
      <div className="sticky bottom-0 z-10 -mb-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white pt-4 pb-6 sm:-mb-7 sm:pb-7">
        <p aria-live="polite" className={slot ? "font-semibold" : "text-sub"}>{slot ? whenText(slot) : "날짜와 시각을 골라 주세요."}</p>
        <Button icon={MessageSquare} disabled={!slot || (now?.on === slot.on && now.at === slot.at)} onClick={save}>{clash ? "겹쳐도 정하기" : now ? "일정 변경" : "면접 제안"}</Button>
      </div>
    </>
  );
}

/** 여러 명의 면접을 고른 날부터 빈 시간에 차례로 잡는다. */
export function PlanMany({ list, w, onDone }: { list: Applicant[]; w: Workplace; onDone: (title: string) => void }) {
  const [from, setFrom] = useState(() => openSlots(w, 1)[0]?.on ?? addDays(w.today, 1));
  const slots = openSlots(w, list.length, from);
  const going = list.slice(0, slots.length);
  return (
    <>
      <Guide items={[
        { icon: CalendarCheck, text: "시작할 날을 고르면 그날부터 빈 시간에 한 명씩 잡습니다. 한 사람씩 나중에 바꿀 수 있습니다." },
        { icon: CalendarX, text: "설정에서 열어 둔 시간만 쓰고 공휴일은 건너뜁니다. 주말은 열어 둔 날만 잡습니다." },
      ]} />
      <div className="grid grid-cols-1 gap-x-9 gap-y-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <MonthGrid w={w} day={from} onDay={setFrom} />
        <section className="flex min-w-0 flex-col gap-3">
          <SectionTitle as="h3" icon={CalendarCheck}>{formatDay(from)}부터 이렇게 잡습니다</SectionTitle>
          <ul aria-live="polite" className="max-h-[360px] overflow-y-auto pr-1 [scrollbar-width:thin]">
            {going.map((a, i) => <li key={a.id} className="grid min-h-11 grid-cols-[72px_minmax(0,1fr)] items-center gap-3 border-b border-line text-label"><strong className="font-semibold">{a.name}</strong><span>{whenText(slots[i])}</span></li>)}
          </ul>
          {going.length < list.length && <p className="text-label text-signal">4주 안에 빈 시간이 {slots.length}개뿐이라 {list.length - going.length}명은 빠집니다. 설정에서 면접 시간을 더 열 수 있습니다.</p>}
        </section>
      </div>
      <div className="sticky bottom-0 z-10 -mb-6 border-t border-line bg-white pt-4 pb-6 sm:-mb-7 sm:pb-7"><FormActions><Button icon={MessageSquare} disabled={!going.length} onClick={() => {
        updateWorkplace(forEach(going.map((a, i) => ({ a, slot: slots[i] })), ({ a, slot }) => proposeInterview(a.id, slot)), { kind: "지원자", text: `${going.length}명의 면접 시간을 잡고 문자를 준비함` });
        onDone(`${going.length}명에게 보낼 면접 문자를 준비했습니다`);
      }}>{going.length}명 면접 제안</Button></FormActions></div>
    </>
  );
}

const WAYS = ["새 날짜를 정했음", "아직 못 정했음"] as const;

/** 면접 문자에 온 답을 관리자가 적는다. onMessage는 준비된 문자를 이어서 보낼 때 부른다. */
export function RecordReply({ a, w, onDone, onMessage }: { a: Applicant; w: Workplace; onDone: () => void; onMessage: () => void }) {
  const [changing, setChanging] = useState(false);
  const [way, setWay] = useState<(typeof WAYS)[number]>(WAYS[0]);
  const i = a.interview!;
  const save = (answer: Parameters<typeof answerInterview>[1], text: string) => updateWorkplace(answerInterview(a.id, answer, stampNow()), { kind: "지원자", text: `${a.name} 님${text}` });
  if (changing) {
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <ChoiceGroup form label="새 날짜를 정했는지" options={WAYS} value={[way]} onPick={setWay} />
          <button type="button" onClick={() => setChanging(false)} className="min-h-11 text-label text-sub underline">다른 답 고르기</button>
        </div>
        {way === WAYS[0] ? <PlanInterview a={a} w={w} asked onDone={onMessage} /> : <Postpone a={a} w={w} onDone={onDone} />}
      </>
    );
  }
  const answers = [
    ...(i.reply === "참석" ? [] : [{ icon: CalendarCheck, title: "온다고 함", text: `${formatSlot(i)}에 만납니다`, run: () => { save("참석", "이 면접에 온다고 답함"); onDone(); } }]),
    { icon: CalendarClock, title: "일정 변경 요청", text: "새 날짜로 옮기거나 다시 연락할 날을 정합니다", run: () => setChanging(true) },
    { icon: CalendarX, title: "지원 취소", text: "면접 시간을 비우고 지원을 마칩니다", run: () => { save("지원 취소", "이 지원을 취소함"); onDone(); } },
    ...(i.reply === "참석" ? [] : [{ icon: BellOff, title: "답 없음", text: "한 번 더 확인하는 문자를 준비합니다", run: () => { save("답 없음", "에게서 면접 답이 없음"); onMessage(); } }]),
  ];
  return (
    <>
      <p>{whenText(i)} 면접입니다. {interviewState(a)}</p>
      <ul className="flex flex-col">
        {answers.map(({ icon: Icon, title, text, run }) => (
          <li key={title}>
            <button type="button" onClick={run} className="grid min-h-[68px] w-full grid-cols-[40px_minmax(0,1fr)] items-center gap-3 border-b border-line text-left row-hover">
              <span className="flex size-10 items-center justify-center rounded-pill bg-fill"><Icon aria-hidden className="size-[18px]" /></span>
              <span><strong className="block font-semibold">{title}</strong><span className="text-label text-sub">{text}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** 새 날짜를 못 정했을 때. 희망 시기를 적고, 다시 연락할 날에 할 일로 올린다. */
function Postpone({ a, w, onDone }: { a: Applicant; w: Workplace; onDone: () => void }) {
  const monday = mondayOf(w.today);
  const times: Record<string, string> = { "다음 주 이후": addDays(monday, 7), "다다음 주 이후": addDays(monday, 14), "다음 달 이후": `${addMonths(w.today, 1).slice(0, 7)}-01` };
  const [wish, setWish] = useState("");
  const [from, setFrom] = useState("");
  return (
    <>
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">언제가 좋다고 했나요?</h3>
        <ChoiceGroup form label="희망 시기" options={Object.keys(times)} value={[wish]} onPick={(v) => { setWish(v); setFrom(times[v]); }} />
        <input aria-label="지원자가 말한 희망 시기" value={wish} maxLength={60} placeholder="들은 대로 적어도 됩니다. 예: 연휴 지나고 평일 오후" onChange={(e) => setWish(e.target.value)} className={`${inputLook} w-full`} />
      </div>
      <label className="flex flex-col items-start gap-1.5 text-label text-sub">다시 연락할 날
        <DateInput min={w.today} value={from} onDate={setFrom} className={inputLook} />
      </label>
      <Guide items={[
        { icon: CalendarX, text: `지금 잡힌 ${formatSlot(a.interview!)}는 비웁니다. 원래 일정은 기록에 남습니다.` },
        { icon: CalendarClock, text: "다시 연락할 날이 되면 오늘 할 일에 나옵니다." },
      ]} />
      <FormActions><Button icon={CalendarClock} disabled={!wish.trim() || !from} onClick={() => {
        updateWorkplace(postponeInterview(a.id, { from, wish: wish.trim() }, stampNow()), { kind: "지원자", text: `${a.name} 님의 면접을 미루고 ${formatDay(from)}에 다시 연락하기로 함` });
        onDone();
      }}>일정 미루기</Button></FormActions>
    </>
  );
}

/** 문자를 지웠을 때 다시 만든다. */
export const remakeInterviewText = (a: Applicant) =>
  updateWorkplace(draftMessage(a.id, "면접 시간 제안"), { kind: "문자", text: `${a.name} 님에게 보낼 면접 문자를 준비함` });
