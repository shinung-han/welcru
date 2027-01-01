"use client";

import { CELLS, ColumnHead } from "@/components/column-head";
import { ArrowLeftRight, ArrowRight, CalendarX, Check, CircleAlert, DoorOpen, MessagesSquare, Save, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { DateInput } from "@/components/date-input";
import { RollText } from "@/components/roll";
import { showOnPhone } from "@/state/use-phone";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { daysBetween, formatDay, formatDayFull } from "@/domain/dates";
import { dueHires, missingPapers, PAPERS, nextOf, PHASES, payToApply, isAutoStart, stageOf, stepsOf, TALK_STEPS, trainingOf, trainingPayday, dueOf, unpaidHires } from "@/domain/onboarding";
import { activeSwapOf } from "@/domain/matching";
import { seatAt } from "@/domain/seats";
import { deptName, hoursOf, placeName, shiftsOf } from "@/domain/department";
import { shiftName } from "@/domain/shift-name";
import { ONBOARDING_STEPS, type Hire, type OnboardingStep, type Workplace } from "@/domain/types";
import { forEach, giveUpJoining, leaveJob, saveTalk, setPapers, setStartDate, setStep, setTraining, setUnpaid, solveUnpaid } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";
import { ChoiceGroup } from "@/components/choice-group";
import { Slide } from "@/components/slide";
import { DeptOptions, ShiftOptions } from "@/components/options";

const LABEL: Partial<Record<OnboardingStep, string>> = { 서류: "등본, 사진, 통장사본 받기", "고객사 등록": "고객사에 외부 협력사원으로 등록", "교육비 신청": "본사에 급여와 함께 교육비 신청", "결격사유 확인": "큰 결격사유가 없는지 확인" };
const label = (s: OnboardingStep) => LABEL[s] ?? (s.endsWith("째") ? `${s} 이야기 나누기` : s);
/** 목록에 적을 지금 상태 */
function nowText(h: Hire, today: string) {
  const { stage, day } = stageOf(h, today);
  return stage === "근무" && h.startsOn ? `근무 ${daysBetween(h.startsOn, today) + 1}일째` : day ? `교육 ${day}일째` : stage;
}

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
  const columns = "grid items-center gap-x-2.5 max-sm:grid-cols-[minmax(0,1fr)_auto] sm:min-w-[616px] sm:grid-cols-[64px_84px_88px_84px_minmax(90px,0.8fr)_minmax(120px,1fr)]";
  return (
    <>
      <PageTitle title={`${working}명이 발령받았고 ${preparing}명이 교육과 발령을 준비합니다`}>
        {due.length ? `오늘은 ${due.slice(0, 2).map(({ h, step }) => `${h.name} 님의 ${step.step === "서류" ? missingPapers(h).join(", ") : step.step.endsWith("째") ? `${step.step} 이야기` : step.step}`).join(", ")}${due.length > 2 ? ` 외 ${due.length - 2}건` : ""}을 챙기면 됩니다.` : unpaidHires(w).length ? `${unpaidHires(w).map((h) => h.name).join(", ")} 님이 교육비를 못 받았다고 해 본사에 확인해야 합니다.` : "오늘 챙길 일은 없습니다."}
      </PageTitle>
      <PayNotice w={w} />
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="relative overflow-x-auto overscroll-x-contain">
          <div className={`${columns} max-sm:hidden border-b border-line px-3 pb-2.5 text-note text-sub`}><ColumnHead>이름</ColumnHead><ColumnHead>자리</ColumnHead><ColumnHead>지금</ColumnHead><ColumnHead>발령일</ColumnHead><ColumnHead>끝낸 일</ColumnHead><ColumnHead>다음 할 일</ColumnHead></div>
          <ul>
            {list.map((h) => {
              const steps = stepsOf(h, w.today);
              const done = steps.filter((s) => s.done).length;
              const next = nextOf(h, w.today);
              return (
                <li key={h.id}>
                  <button type="button" aria-pressed={h.id === cur.id} onClick={() => { setWho(h.id); showOnPhone("hire"); }} className={`${columns} min-h-[64px] w-full rounded-item border-b border-line px-3 max-sm:py-3 max-sm:text-left ${CELLS.sm} transition-colors relative isolate ${h.id === cur.id ? "" : "hover:bg-hover"} ${h.left ? "text-sub" : ""}`}>
                    {h.id === cur.id && <Slide id="joining" className="-z-10 rounded-item bg-fill" />}
                    <strong className="font-semibold">{h.name}</strong>
                    <span className="text-label max-sm:row-start-2"><strong className="font-semibold max-sm:pr-1 max-sm:font-normal sm:block sm:text-body">{shiftName(w.shifts, h.shift)}</strong><span className="text-sub">{deptName(w.departments, h.dept)}</span></span>
                    <span className="text-label max-sm:text-right">{nowText(h, w.today)}</span>
                    <span className={`max-sm:row-start-2 max-sm:text-right max-sm:text-label ${h.startsOn ? "max-sm:text-sub" : "text-signal"}`}>{h.startsOn ? formatDay(h.startsOn) : "정하기"}<span className="sm:hidden">{h.startsOn ? " 발령" : ""}</span></span>
                    <span className="flex items-center gap-2.5 max-sm:col-start-2 max-sm:row-start-3 max-sm:w-28" aria-label={`${ONBOARDING_STEPS.length}가지 중 ${done}가지`}>
                      <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-pill bg-line"><motion.span className="block h-full origin-left bg-ink" initial={{ scaleX: 0 }} animate={{ scaleX: done / ONBOARDING_STEPS.length }} transition={{ type: "spring", stiffness: 80, damping: 18 }} /></span>
                      <span aria-hidden className="text-note text-sub">{done}/{ONBOARDING_STEPS.length}</span>
                    </span>
                    <span className={`text-label max-sm:row-start-3 ${next?.late ? "text-signal" : ""}`}>{h.left ? "그만둠" : !trainingOf(h) ? "교육 날짜 정하기" : !next ? "30일을 채움" : next.step === "서류" && h.papers.length ? `${missingPapers(h).join(", ")} 받기` : label(next.step)}</span>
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
  const t = trainingOf(h);
  const gap = t && h.startsOn ? daysBetween(t.to, h.startsOn) : null;
  const note = (text: string) => ({ kind: "입사" as const, text: `${h.name} 님, ${text}` });
  return (
    <div id="hire" className="flex scroll-mt-20 flex-col gap-7">
      <section>
        <h2 className="text-title font-bold">{h.name} 님의 교육과 30일</h2>
        <p>{placeName(w, h.dept, h.shift)} 근무{h.staffId && <> <Link href={`/staff/${h.staffId}`} className="inline-block py-1 pl-2 text-label underline">직원 정보 보기</Link></>}</p>
        <p className="text-sub">{h.left ? `${formatDay(h.left.lastDay)}까지 일했습니다.` : h.staffId && h.startsOn ? `발령받아 일한 지 ${daysBetween(h.startsOn, w.today) + 1}일째입니다.` : !t ? "교육 첫날을 정하면 할 일의 날짜가 나옵니다." : { "교육 중": `교육 ${stageOf(h, w.today).day}일째입니다.`, "교육 전": `${formatDay(t.from)}에 교육을 시작합니다.` }[stageOf(h, w.today).stage as string] ?? (h.startsOn ? `교육을 마쳤고 ${formatDay(h.startsOn)} 발령을 기다립니다.` : "교육을 마쳤고 발령일을 정해야 합니다.")}</p>
        {!h.left && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(168px,1fr))] gap-3 pt-3">
            {([
              ["교육 첫날", t?.from ?? "", undefined, (d: string) => setTraining(h.id, d)],
              ["교육 마지막 날", t?.to ?? "", t?.from, (d: string) => setTraining(h.id, t?.from ?? d, d)],
              ["발령일", h.startsOn ?? "", undefined, (d: string) => setStartDate(h.id, d)],
            ] as const).map(([name, value, min, change]) => (
              <label key={name} className="flex flex-col gap-1 text-note text-sub">{name}
                <DateInput min={min} value={value} onDate={(d) => d && updateWorkplace(change(d), note(`${name}을 ${formatDay(d)}로 정함`))} className={`${inputLook} w-full`} />
              </label>
            ))}
          </div>
        )}
        {!h.left && h.applicantId && <PlaceNote h={h} w={w} />}
        {!h.left && gap !== null && gap <= 0 && <p className="pt-2 text-label text-signal">교육이 끝나기 전에 발령일이 잡혀 있습니다. 날짜를 확인해 주세요.</p>}
        {!h.left && !h.staffId && isAutoStart(h) && <p className="pt-2 text-label text-sub">발령일은 교육이 끝난 다음 평일로 자동으로 정한 날짜입니다. 실제와 다르면 바꿔 주세요.</p>}
        {!h.left && gap !== null && gap > 3 && <p className="pt-2 text-label text-sub">교육이 끝나고 {gap}일 뒤에 발령합니다.</p>}
        {PHASES.map((p) => (
          <div key={p.name} className="pt-6">
            <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-ink pb-2 font-bold">
              {{ 교육: "교육 기간", 발령: "발령일", 교육비: "교육비", "30일": "발령 뒤 30일" }[p.name]}
              <span className="text-label font-normal text-sub">{p.name === "교육" ? (t ? `${formatDay(t.from)}부터 ${formatDay(t.to)}까지` : "정하지 않음") : p.name === "발령" ? (h.startsOn ? formatDayFull(h.startsOn) : "정하지 않음") : p.name === "교육비" ? (t ? `${formatDay(trainingPayday(h, w.payday)!)} 급여일에 들어감` : "") : ""}</span>
            </h3>
            <ol>
              {steps.filter((s) => p.steps.includes(s.step)).map((s) => {
                const talk = h.talks.find((t) => t.step === s.step);
                const isTalk = TALK_STEPS.includes(s.step);
                return (
                  <li key={s.step} className="border-b border-line py-1.5">
                    <div className="flex items-center gap-3 max-sm:-ml-3 max-sm:gap-1">
                      <button type="button" role="checkbox" aria-checked={Boolean(s.done)} aria-label={label(s.step)} disabled={isTalk || s.step === "서류" || (Boolean(h.left) && s.step !== "교육비 신청")} onClick={() => updateWorkplace(setStep(h.id, s.step, !s.done), note(`${s.step}${s.done ? "을 다시 엶" : "을 마침"}`))} className="press flex size-11 shrink-0 items-center justify-center">
                        <span className={`flex size-5 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${s.done ? "border-ink bg-ink text-white" : s.late ? "border-signal" : "border-control"}`}>
                          {s.done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><Check aria-hidden className="size-3.5" strokeWidth={3.6} /></motion.span>}
                        </span>
                      </button>
                      <span className="flex-1">{label(s.step)}</span>
                      <span className={`shrink-0 text-label ${s.late ? "text-signal" : "text-sub"}`}>{s.done ? formatDay(s.done) : s.due ? (s.due === w.today ? "오늘까지" : s.due < w.today ? `${formatDay(s.due)}까지였음` : `${formatDay(s.due)} 예정`) : ""}</span>
                    </div>
                    {s.step === "서류" && !h.left && (
                      <div role="group" aria-label="받은 서류" className="flex flex-wrap gap-2 pb-2 pl-14 max-sm:pl-11">
                        {PAPERS.map((p) => {
                          const on = h.papers.includes(p);
                          return <button key={p} type="button" aria-pressed={on} onClick={() => updateWorkplace(setPapers(h.id, on ? h.papers.filter((x) => x !== p) : [...h.papers, p]), note(`${p}${on ? "을 받지 않음으로 고침" : "을 받음"}`))} className={`press min-h-10 rounded-pill border px-4 text-label font-semibold ${on ? "border-ink bg-ink text-white" : "border-control hover:bg-fill"}`}>{p}</button>;
                        })}
                      </div>
                    )}
                    {s.step === "교육비 신청" && t && <Pay h={h} w={w} />}
                    {s.step === "결격사유 확인" && !s.done && !h.left && !h.staffId && <p className="pb-2 pl-14 max-sm:pl-11 text-note text-sub">사람이 확인하고 표시합니다. 결격사유가 있으면 맨 아래에서 발령하지 않기로 정할 수 있습니다.</p>}
                    {talk && <p className="pb-2 pl-14 max-sm:pl-11 text-label text-sub">{talk.plan}. {talk.note}</p>}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>
      {!h.left && h.staffId && steps.some((s) => TALK_STEPS.includes(s.step) && !s.done) && <Talk key={h.talks.length} h={h} w={w} step={TALK_STEPS.find((s) => !h.done[s])!} />}
      {h.left ? (
        <section className="flex flex-col items-start gap-4 rounded-panel bg-ink p-7 max-sm:p-5 text-white">
          <div><h2 className="text-title font-bold">{deptName(w.departments, h.dept)} {hoursOf(w, h.dept, [h.shift])}에 빈자리가 생겼습니다</h2><p className="text-on-ink-sub">본인이 말한 이유: {h.left.reason}</p></div>
          <ButtonLink tone="inverse" icon={ArrowRight} href={`/joining/${h.id}/refill`}>빈자리 채우기</ButtonLink>
        </section>
      ) : ending ? <Ending h={h} w={w} onClose={() => setEnding(false)} /> : (
        <div><Button tone="secondary" icon={DoorOpen} onClick={() => setEnding(true)}>{h.staffId ? "퇴사 등록" : "발령 취소"}</Button></div>
      )}
    </div>
  );
}

/** 정원을 넘겨 합격했거나, 이 사람 때문에 다른 근무자가 옮길 때의 상태 */
function PlaceNote({ h, w }: { h: Hire; w: Workplace }) {
  const c = activeSwapOf(h.applicantId!, w);
  const over = seatAt(w, h)?.over ?? 0;
  if (!c && !over) return null;
  const staff = w.staff.find((p) => p.id === c?.staffId);
  const on = c?.on ?? h.startsOn;
  const text = c && staff
    ? c.status === "승인" ? `${staff.name} 님이 ${on ? formatDay(on) : "발령일"}부터 ${placeName(w, c.toDept ?? staff.dept, c.to)}로 옮겨 자리가 맞습니다.`
      : c.status === "동의" ? `${staff.name} 님이 옮기는 데 동의했습니다. 옮기는 날을 정해 주세요.` : `${staff.name} 님에게 ${placeName(w, c.toDept ?? staff.dept, c.to)}로 옮길지 묻고 있습니다.`
    : h.overOk ? `정원을 넘겨 함께 일하기로 했습니다. 지금 ${over}명 많습니다.` : `${placeName(w, h.dept, h.shift)}는 정원보다 ${over}명 많습니다. 누가 옮길지 정해 주세요.`;
  const signal = c ? c.status !== "승인" : !h.overOk;
  return (
    <div className={`mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-item px-5 py-3 ${signal ? "border border-signal" : "bg-fill"}`}>
      <p className="min-w-0 flex-[1_1_220px] text-label">{text}</p>
      <ButtonLink tone={signal ? "secondary" : "onFill"} icon={ArrowLeftRight} className="min-h-11 px-4 text-label" href={`/match/${h.applicantId}`}>{c?.status === "승인" ? "날짜 수정" : "자리 맞추기"}</ButtonLink>
    </div>
  );
}

/** 월말이 다가오면 교육비를 신청할 사람을 한꺼번에 보여 준다. */
function PayNotice({ w }: { w: Workplace }) {
  const list = payToApply(w);
  if (!list.length) return null;
  const due = list.map((h) => dueOf(h, "교육비 신청")!).sort()[0];
  const names = list.map((h) => h.name).join(", ");
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-panel border border-signal px-6 py-5 max-sm:px-5">
      <div className="flex-[1_1_360px]">
        <h2 className="font-semibold"><RollText>{formatDay(due)}까지 본사에 교육비를 신청할 사람이 {list.length}명입니다</RollText></h2>
        <p className="text-label text-sub">{names} 님입니다. 직원 급여를 신청할 때 함께 올리면 {formatDay(trainingPayday(list[0], w.payday)!)} 급여일에 들어갑니다.</p>
      </div>
      <Button icon={Check} onClick={() => updateWorkplace(forEach(list, (h) => setStep(h.id, "교육비 신청", true)), { kind: "입사", text: `${names} 님의 교육비를 신청함` })}>신청 완료</Button>
    </section>
  );
}

/** 신청한 뒤에는 급여일과, 못 받았다는 말이 있었는지만 남긴다. 금액은 다루지 않는다. */
function Pay({ h, w }: { h: Hire; w: Workplace }) {
  const [note, setNote] = useState<string | null>(null);
  const day = trainingPayday(h, w.payday)!;
  const log = (text: string) => ({ kind: "입사" as const, text: `${h.name} 님, ${text}` });
  const small = "min-h-11 px-4 text-label";
  const box = "flex flex-col items-start gap-2 pb-3 pl-14 max-sm:pl-11 text-label";
  if (!h.done["교육비 신청"]) return <p className={`${box} text-note text-sub`}>직원 급여를 신청할 때 함께 올립니다. 금액은 적지 않습니다.</p>;
  if (h.unpaid) {
    return (
      <div className={box}>
        <p className={h.unpaid.solvedOn ? "text-sub" : "text-signal"}>{formatDay(h.unpaid.saidOn)}에 교육비를 못 받았다고 했습니다.{h.unpaid.note && ` ${h.unpaid.note}`}{h.unpaid.solvedOn && ` ${formatDay(h.unpaid.solvedOn)}에 해결했습니다.`}</p>
        <div className="flex flex-wrap gap-2">
          {!h.unpaid.solvedOn && <Button tone="secondary" icon={Check} className={small} onClick={() => updateWorkplace(solveUnpaid(h.id), log("교육비 문제를 해결함"))}>해결</Button>}
          <button type="button" onClick={() => updateWorkplace(setUnpaid(h.id, null), log("교육비 기록을 지움"))} className="min-h-11 px-2 underline">기록 지우기</button>
        </div>
      </div>
    );
  }
  if (w.today < day) return <p className={`${box} text-sub`}>{formatDay(day)} 급여일에 들어갑니다. 그날 안 들어오면 말해 달라고 알려 주세요.</p>;
  return (
    <div className={box}>
      <p className="text-sub">{formatDay(day)} 급여일이 지났습니다. 못 받았다는 말은 없었습니다.</p>
      {note === null ? <Button tone="secondary" icon={CircleAlert} className={small} onClick={() => setNote("")}>못 받음</Button> : (
        <div className="flex w-full flex-wrap gap-2">
          <input aria-label="들은 말" placeholder="들은 말 (비워도 됩니다)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={`${inputLook} flex-[1_1_200px]`} />
          <Button icon={Save} className={small} onClick={() => { updateWorkplace(setUnpaid(h.id, note.trim()), log("교육비를 못 받았다고 함")); setNote(null); }}>저장</Button>
          <Button tone="secondary" icon={X} className={small} onClick={() => setNote(null)}>취소</Button>
        </div>
      )}
    </div>
  );
}

const PLANS = ["계속", "옮기고 싶음", "그만두고 싶음"] as const;
function Talk({ h, w, step }: { h: Hire; w: Workplace; step: OnboardingStep }) {
  const [plan, setPlan] = useState<(typeof PLANS)[number] | "">("");
  const [wish, setWish] = useState("");
  const [wishDept, setWishDept] = useState("");
  const [note, setNote] = useState("");
  /** 고른 부서가 지금 시간대를 쓰지 않으면 그 부서의 시간대 중에서 골라야 한다. */
  const stay = (dept: string) => shiftsOf(w, dept).some((s) => s.id === h.shift);
  const pickWishDept = (dept: string) => {
    const list = shiftsOf(w, dept || h.dept);
    setWishDept(dept);
    if (wish ? !list.some((s) => s.id === wish) : dept && !stay(dept)) setWish(dept ? list[0].id : "");
  };
  const ready = plan && (plan !== "옮기고 싶음" || wish || wishDept);
  return (
    <section className="flex flex-col gap-3 rounded-panel bg-fill p-6">
      <SectionTitle icon={MessagesSquare}>{step}에 물어볼 것</SectionTitle>
      <ul className="list-disc pl-5 text-label text-sub"><li>지금 시간대로 계속 일할 수 있나요?</li><li>일하면서 가장 헷갈리는 장소나 업무가 있나요?</li><li>도움이 필요한 일이 있나요?</li></ul>
      <ChoiceGroup form label="앞으로의 생각" options={PLANS} value={plan ? [plan] : []} onPick={setPlan} onFill />
      {plan === "옮기고 싶음" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <select aria-label="옮기고 싶은 부서" value={wishDept} onChange={(e) => pickWishDept(e.target.value)} className={inputLook}>
          <option value="">지금 부서 그대로</option>
          <DeptOptions of={w.departments} without={h.dept} />
        </select>
        <select aria-label="옮기고 싶은 시간대" value={wish} onChange={(e) => setWish(e.target.value)} className={inputLook}>
          {(!wishDept || stay(wishDept)) && <option value="">{wishDept ? "지금 시간대 그대로" : "어느 시간대인가요?"}</option>}
          <ShiftOptions of={shiftsOf(w, wishDept || h.dept)} without={h.shift} />
        </select>
        </div>
      )}
      <input aria-label="들은 말" placeholder="들은 말을 적어 주세요" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={inputLook} />
      <FormActions><Button icon={Save} disabled={!ready || !note.trim()} onClick={() => plan && updateWorkplace(saveTalk(h.id, { step, plan, note: note.trim() }, wish || wishDept ? { shift: wish || h.shift, ...(wishDept ? { dept: wishDept } : {}) } : undefined), { kind: "입사", text: `${h.name} 님과 ${step} 이야기를 나눔` })}>저장</Button></FormActions>
      <p className="text-note text-sub">부서나 시간대를 옮기고 싶다는 답은 배치판에 희망으로 기록됩니다.</p>
    </section>
  );
}

function Ending({ h, w, onClose }: { h: Hire; w: Workplace; onClose: () => void }) {
  const [day, setDay] = useState(w.today);
  const [reason, setReason] = useState("");
  const save = () => {
    if (h.staffId) updateWorkplace(leaveJob(h.id, day, reason.trim()), { kind: "입사", text: `${h.name} 님이 ${formatDay(day)}까지 일하고 그만두기로 함` });
    else updateWorkplace(giveUpJoining(h.id, reason.trim(), stampNow()), { kind: "입사", text: `${h.name} 님을 발령하지 않기로 함` });
    onClose();
  };
  return (
    <section className="slide-in flex flex-col gap-3 rounded-panel border border-line p-6">
      <SectionTitle icon={CalendarX}>{h.staffId ? "그만두는 날과 이유" : "발령하지 않는 이유"}</SectionTitle>
      {h.staffId && <DateInput aria-label="마지막 근무일" value={day} onDate={(d) => d && setDay(d)} className={inputLook} />}
      <input aria-label="이유" placeholder={h.staffId ? "본인이 말한 이유만 적어 주세요" : "본인이 말했거나 확인한 이유를 적어 주세요"} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={inputLook} />
      <FormActions><Button tone="secondary" icon={X} onClick={onClose}>취소</Button><Button icon={Save} disabled={!reason.trim()} onClick={save}>저장</Button></FormActions>
    </section>
  );
}
