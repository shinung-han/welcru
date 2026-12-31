"use client";

import { ArrowRight, Check, DoorOpen } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { daysBetween, formatDay } from "@/domain/dates";
import { dueHires, missingPapers, PAPERS, stepsOf, TALK_STEPS } from "@/domain/onboarding";
import { shiftName, shiftsWithHours } from "@/domain/shift-name";
import { ONBOARDING_STEPS, type Hire, type OnboardingStep, type Workplace } from "@/domain/types";
import { giveUpJoining, leaveJob, saveTalk, setPapers, setStartDate, setStep } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

const label = (s: OnboardingStep) => (s === "서류" ? "등본, 사진, 통장사본 받기" : s.endsWith("째") ? `${s} 이야기 나누기` : s);

export function JoiningView({ start }: { start?: string }) {
  const w = useWorkplace();
  const [who, setWho] = useState(start);
  const due = dueHires(w);
  // 챙길 일이 있는 사람부터, 그만둔 사람은 맨 아래에 둔다.
  const rank = (h: Hire) => (h.left ? 3 : due.some((d) => d.h.id === h.id) ? 0 : h.done["30일째"] ? 2 : 1);
  const list = [...w.hires].sort((a, b) => rank(a) - rank(b) || (a.startsOn ?? "9").localeCompare(b.startsOn ?? "9"));
  const cur = w.hires.find((h) => h.id === who) ?? list[0];
  const working = w.hires.filter((h) => h.staffId && !h.left).length;
  const preparing = w.hires.filter((h) => !h.staffId).length;
  if (!cur) return <PageTitle title="아직 입사를 준비하는 사람이 없습니다">합격이 정해지면 여기에 나옵니다.</PageTitle>;
  const columns = "grid min-w-[620px] grid-cols-[76px_56px_96px_minmax(150px,1fr)_minmax(130px,0.8fr)] items-center gap-3";
  return (
    <>
      <PageTitle title={`${working}명이 일을 시작했고, ${preparing}명이 준비하고 있습니다`}>
        {due.length ? `오늘은 ${due.slice(0, 2).map(({ h, step }) => `${h.name} 님의 ${step.step === "서류" ? missingPapers(h).join(", ") : step.step.endsWith("째") ? `${step.step} 이야기` : step.step}`).join(", ")}${due.length > 2 ? ` 외 ${due.length - 2}건` : ""}을 챙기면 됩니다.` : "오늘 챙길 일은 없습니다."}
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="relative overflow-x-auto overscroll-x-contain">
          <div className={`${columns} border-b border-line px-3 pb-2.5 text-note text-sub`}><span>이름</span><span>시간대</span><span>시작일</span><span>끝낸 일</span><span>다음 할 일</span></div>
          <ul>
            {list.map((h) => {
              const steps = stepsOf(h, w.today);
              const done = steps.filter((s) => s.done).length;
              const next = steps.find((s) => !s.done);
              return (
                <li key={h.id}>
                  <button type="button" aria-pressed={h.id === cur.id} onClick={() => setWho(h.id)} className={`${columns} min-h-[64px] w-full rounded-item border-b border-line px-3 text-left transition-colors ${h.id === cur.id ? "bg-fill" : "hover:bg-hover"} ${h.left ? "text-sub" : ""}`}>
                    <strong className="font-semibold">{h.name}</strong>
                    <span>{shiftName(w.shifts, h.shift)}</span>
                    <span className={h.startsOn ? "" : "text-signal"}>{h.startsOn ? formatDay(h.startsOn) : "정하기"}</span>
                    <span className="flex items-center gap-2.5" aria-label={`${ONBOARDING_STEPS.length}가지 중 ${done}가지`}>
                      <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-pill bg-line"><motion.span className="block h-full origin-left bg-ink" initial={{ scaleX: 0 }} animate={{ scaleX: done / ONBOARDING_STEPS.length }} transition={{ type: "spring", stiffness: 80, damping: 18 }} /></span>
                      <span aria-hidden className="text-note text-sub">{done}/{ONBOARDING_STEPS.length}</span>
                    </span>
                    <span className={`text-label ${next?.late ? "text-signal" : ""}`}>{h.left ? "그만둠" : !next ? "30일을 채움" : next.step === "서류" && h.papers.length ? `${missingPapers(h).join(", ")} 받기` : label(next.step)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={cur.id} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}><Detail h={cur} w={w} /></motion.div>
        </AnimatePresence>
      </div>
    </>
  );
}

function Detail({ h, w }: { h: Hire; w: Workplace }) {
  const [ending, setEnding] = useState(false);
  const steps = stepsOf(h, w.today);
  const note = (text: string) => ({ kind: "입사" as const, text: `${h.name} 님, ${text}` });
  return (
    <div className="flex flex-col gap-7">
      <section>
        <h2 className="text-title font-bold">{h.name} 님의 30일</h2>
        <p className="text-sub">{h.left ? `${formatDay(h.left.lastDay)}까지 일했습니다.` : h.staffId && h.startsOn ? `일을 시작한 지 ${daysBetween(h.startsOn, w.today) + 1}일째입니다.` : h.startsOn ? `${formatDay(h.startsOn)}에 시작합니다.` : "시작일을 정하면 할 일의 날짜가 나옵니다."}</p>
        {!h.staffId && !h.left && (
          <label className="flex flex-wrap items-center gap-3 pt-3 text-label text-sub">시작일
            <input type="date" min={w.today} value={h.startsOn ?? ""} onChange={(e) => e.target.value && updateWorkplace(setStartDate(h.id, e.target.value), note(`시작일을 ${formatDay(e.target.value)}로 정함`))} className={inputLook} />
          </label>
        )}
        <ol className="pt-3">
          {steps.map((s) => {
            const talk = h.talks.find((t) => t.step === s.step);
            const isTalk = TALK_STEPS.includes(s.step);
            return (
              <li key={s.step} className="border-b border-line py-1.5">
                <div className="flex items-center gap-3">
                  <button type="button" role="checkbox" aria-checked={Boolean(s.done)} aria-label={label(s.step)} disabled={isTalk || s.step === "서류" || Boolean(h.left)} onClick={() => updateWorkplace(setStep(h.id, s.step, !s.done), note(`${s.step}${s.done ? "을 다시 엶" : "을 마침"}`))} className="press flex size-11 shrink-0 items-center justify-center">
                    <span className={`flex size-6 items-center justify-center rounded-pill border-[1.5px] transition-colors ${s.done ? "border-ink bg-ink text-white" : s.late ? "border-signal" : "border-control"}`}>
                      {s.done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><Check aria-hidden className="size-4" strokeWidth={3} /></motion.span>}
                    </span>
                  </button>
                  <span className="flex-1">{label(s.step)}</span>
                  <span className={`text-label ${s.late ? "text-signal" : "text-sub"}`}>{s.done ? formatDay(s.done) : s.due ? (s.due === w.today ? "오늘까지" : `${formatDay(s.due)} 예정`) : ""}</span>
                </div>
                {s.step === "서류" && !h.left && (
                  <div role="group" aria-label="받은 서류" className="flex flex-wrap gap-2 pb-2 pl-14">
                    {PAPERS.map((p) => {
                      const on = h.papers.includes(p);
                      return <button key={p} type="button" aria-pressed={on} onClick={() => updateWorkplace(setPapers(h.id, on ? h.papers.filter((x) => x !== p) : [...h.papers, p]), note(`${p}${on ? "을 받지 않음으로 고침" : "을 받음"}`))} className={`press min-h-10 rounded-pill px-4 text-label font-semibold ${on ? "bg-ink text-white" : "bg-fill"}`}>{p}</button>;
                    })}
                  </div>
                )}
                {talk && <p className="pb-2 pl-14 text-label text-sub">{talk.plan}. {talk.note}</p>}
              </li>
            );
          })}
        </ol>
      </section>
      {!h.left && h.staffId && steps.some((s) => TALK_STEPS.includes(s.step) && !s.done) && <Talk key={h.talks.length} h={h} w={w} step={TALK_STEPS.find((s) => !h.done[s])!} />}
      {h.left ? (
        <section className="flex flex-col items-start gap-4 rounded-panel bg-ink p-7 text-white">
          <div><h2 className="text-title font-bold">{shiftsWithHours(w.shifts, [h.shift])}에 빈자리가 생겼습니다</h2><p className="text-on-ink-sub">본인이 말한 이유: {h.left.reason}</p></div>
          <ButtonLink tone="inverse" icon={ArrowRight} href={`/joining/${h.id}/refill`}>그만둔 자리 다시 채우기</ButtonLink>
        </section>
      ) : ending ? <Ending h={h} w={w} onClose={() => setEnding(false)} /> : (
        <div><Button tone="secondary" icon={DoorOpen} onClick={() => setEnding(true)}>{h.staffId ? "그만두기로 했습니다" : "입사하지 않기로 했습니다"}</Button></div>
      )}
    </div>
  );
}

const PLANS = ["계속", "옮기고 싶음", "그만두고 싶음"] as const;
function Talk({ h, w, step }: { h: Hire; w: Workplace; step: OnboardingStep }) {
  const [plan, setPlan] = useState<(typeof PLANS)[number] | "">("");
  const [wish, setWish] = useState("");
  const [note, setNote] = useState("");
  const ready = plan && (plan !== "옮기고 싶음" || wish);
  return (
    <section className="flex flex-col gap-3 rounded-panel bg-fill p-6">
      <h2 className="text-section font-bold">{step}에 물어볼 것</h2>
      <ul className="list-disc pl-5 text-label text-sub"><li>지금 시간대로 계속 일할 수 있나요?</li><li>일하면서 가장 헷갈리는 장소나 업무가 있나요?</li><li>도움이 필요한 일이 있나요?</li></ul>
      <div role="group" aria-label="앞으로의 생각" className="flex flex-wrap gap-2">
        {PLANS.map((p) => <button key={p} type="button" aria-pressed={plan === p} onClick={() => setPlan(p)} className={`press min-h-11 rounded-pill px-4 text-label font-semibold ${plan === p ? "bg-ink text-white" : "bg-white"}`}>{p}</button>)}
      </div>
      {plan === "옮기고 싶음" && (
        <select aria-label="옮기고 싶은 시간대" value={wish} onChange={(e) => setWish(e.target.value)} className={inputLook}>
          <option value="">어느 시간대인가요?</option>
          {w.shifts.filter((s) => s.id !== h.shift).map((s) => <option key={s.id} value={s.id}>{shiftsWithHours(w.shifts, [s.id])}</option>)}
        </select>
      )}
      <input aria-label="들은 말" placeholder="들은 말을 적어 주세요" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={inputLook} />
      <div><Button disabled={!ready || !note.trim()} onClick={() => plan && updateWorkplace(saveTalk(h.id, { step, plan, note: note.trim() }, wish || undefined), { kind: "입사", text: `${h.name} 님과 ${step} 이야기를 나눔` })}>이야기 기록하기</Button></div>
      <p className="text-note text-sub">시간대를 옮기고 싶다는 답은 배치판에 희망으로 기록됩니다.</p>
    </section>
  );
}

function Ending({ h, w, onClose }: { h: Hire; w: Workplace; onClose: () => void }) {
  const [day, setDay] = useState(w.today);
  const [reason, setReason] = useState("");
  const save = () => {
    if (h.staffId) updateWorkplace(leaveJob(h.id, day, reason.trim()), { kind: "입사", text: `${h.name} 님이 ${formatDay(day)}까지 일하고 그만두기로 함` });
    else updateWorkplace(giveUpJoining(h.id, reason.trim(), stampNow()), { kind: "입사", text: `${h.name} 님이 입사하지 않기로 함` });
    onClose();
  };
  return (
    <section className="slide-in flex flex-col gap-3 rounded-panel border border-line p-6">
      <h2 className="text-section font-bold">{h.staffId ? "그만두는 날과 이유" : "입사하지 않는 이유"}</h2>
      {h.staffId && <input type="date" aria-label="마지막 근무일" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className={inputLook} />}
      <input aria-label="본인이 말한 이유" placeholder="본인이 말한 이유만 적어 주세요" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={inputLook} />
      <div className="flex gap-2"><Button disabled={!reason.trim()} onClick={save}>기록하기</Button><Button tone="secondary" onClick={onClose}>취소</Button></div>
    </section>
  );
}
