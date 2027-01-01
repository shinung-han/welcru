"use client";

import { withGa, withRo } from "@/domain/josa";
import { ArrowLeftRight, Check, ClipboardCheck, FileText, History, MessageSquare, RotateCcw, Send, Sprout } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateInput } from "@/components/date-input";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { RadioList } from "@/components/radio-list";
import { inputLook } from "@/components/text-field";
import { formatDay, formatDayFull, formatStamp } from "@/domain/dates";
import { defaultStart } from "@/domain/onboarding";
import { deptName, hoursOf, placeName, shiftsOf } from "@/domain/department";
import { missingItems } from "@/domain/interview";
import { activeSwapOf, swapsForHire } from "@/domain/matching";
import { seatAt } from "@/domain/seats";
import { shiftName } from "@/domain/shift-name";
import { findUnfair } from "@/domain/memo";
import type { Applicant } from "@/domain/types";
import { accept, askDirector, askRecheck, cancelRequest, decline, hasSeat, seatDept } from "@/state/actions";
import { nameOf, roleName, signIn, stampNow, updateWorkplace, useDemo } from "@/state/store";
import { Trail } from "../../people/[id]/person-view";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";
import { DeptOptions, ShiftOptions } from "@/components/options";

const ROLES = ["부소장", "소장"] as const;

export function ReviewView({ id }: { id: string }) {
  const demo = useDemo();
  const { workplace: w, role } = demo;
  const a = w.applicants.find((x) => x.id === id);
  if (!a || a.erased) return <PageTitle back={{ href: "/people", label: "지원자" }} title="지원자를 찾을 수 없습니다" />;
  const back = { href: `/people/${a.id}`, label: `${a.name} 님` };
  const r = a.request;
  const boss = role === "소장";
  const asked = a.trail?.find((t) => t.text.startsWith("확인 요청"));
  const title = a.outcome
    ? `${a.name} 님의 ${a.outcome.result}${a.outcome.result === "합격" ? "이" : "가"} 정해졌습니다`.replace("불합격가", "불합격이")
    : !r ? `${a.name} 님을 어떻게 할까요?`
      : r.status === "다시 확인" ? "다시 확인이 필요합니다"
        : boss ? `${a.name} 님의 합격을 확인해 주세요` : `${nameOf(demo, "소장")}의 확인을 기다리고 있습니다`;
  const shift = r?.shift;
  const missing = missingItems(a.review);
  return (
    <>
      <PageTitle
        back={back} title={title}
        actions={r?.status === "확인 요청" && (
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="text-note text-sub">역할을 바꿔 이어서 해 보기</span>
            <ChoiceGroup label="역할" options={ROLES.map((r) => roleName(demo, r))} value={[roleName(demo, role)]} onPick={(v) => signIn(ROLES.find((r) => roleName(demo, r) === v)!)} />
          </div>
        )}
      >
        {a.outcome ? "누가 언제 왜 정했는지 아래에 남아 있습니다." : r && asked ? `${withGa(asked.who)} ${formatStamp(asked.at, w.today)}에 요청했습니다.` : "이유를 적어야 정할 수 있습니다. 다음에 다시 지원했을 때 이 기록을 봅니다."}
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-8">
          <section className="rounded-panel bg-fill px-7 py-6 max-sm:p-5">
            <SectionTitle icon={FileText} className="pb-1">정리한 내용</SectionTitle>
            <Facts items={[
              ...(r ? [{ label: "의견", value: `합격, ${placeName(w, r.dept ?? a.dept, r.shift)} 근무${r.trainOn ? `, ${formatDay(r.trainOn)} 교육 시작` : ""}${r.startsOn ? `, ${formatDay(r.startsOn)} 발령` : r.trainOn ? "" : ", 교육 날짜는 상의"}` }, { label: "이유", value: r.reason }, ...(r.overOk ? [{ label: "자리", value: "정원을 넘겨 함께 일하기로 함" }] : [])] : []),
              { label: "지원 부서", value: deptName(w.departments, a.dept) },
              { label: "근무 조건", value: a.answers ? `${hoursOf(w, a.dept, a.answers.shifts)} 가능, 주말 ${a.answers.weekend ?? "확인 필요"}` : "확인 필요" },
              { label: "지난 지원", value: (() => { const p = w.pastRecords.find((x) => x.id === a.pastId); return p ? `${formatDay(p.appliedOn)}, ${p.result}. ${p.reason}` : "없음"; })() },
              { label: "모르는 것", value: missing.length ? <span className="text-signal">{missing.join(", ")}은 묻지 못했습니다</span> : "없습니다" },
            ]} />
            <Link href={`/interview/${a.id}`} className="inline-flex min-h-11 items-center text-label underline">면접 메모 원문 보기</Link>
          </section>
          {a.outcome ? <Decided a={a} />
            : !r ? <Opinion key={a.id} a={a} />
              : r.status === "확인 요청" ? (boss ? <Director a={a} /> : <Waiting a={a} />)
                : boss ? <p className="text-sub">{withGa(roleName(demo, "부소장"))} 확인하고 다시 요청하면 오늘 할 일에 알려 드립니다.</p>
                  : <Opinion key={`again-${a.id}`} a={a} again />}
        </div>
        <section>
          <SectionTitle icon={History} className="pb-2">결정 기록</SectionTitle>
          <Trail a={a} today={w.today} />
          {shift && !a.outcome && <SeatNote applicantId={a.id} shift={shift} dept={r?.dept ?? a.dept} />}
        </section>
      </div>
    </>
  );
}

function SeatNote({ applicantId, shift, dept }: { applicantId: string; shift: string; dept?: string }) {
  const { workplace: w } = useDemo();
  const ok = hasSeat(w, applicantId, shift, dept);
  const place = placeName(w, dept, shift);
  return <p className={`pt-4 text-label ${ok ? "text-sub" : "text-signal"}`}>{ok ? `${place}에 받을 자리가 있습니다.` : `지금 ${place}에는 빈자리가 없습니다. 합격시키면 정원을 넘습니다.`}</p>;
}

function Reason({ value, onChange, label = "이유" }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-label text-sub">
      {label}
      <textarea value={value} rows={3} maxLength={300} onChange={(e) => onChange(e.target.value)} className="rounded-input border border-control bg-white p-4 text-body text-ink" />
      {findUnfair(value).length > 0 && <span className="text-signal">나이, 외모, 가족, 건강처럼 일과 관계없는 이유는 적을 수 없습니다.</span>}
    </label>
  );
}
const usable = (v: string) => Boolean(v.trim()) && findUnfair(v).length === 0;

/** 부소장의 의견. 합격은 소장에게 올리고, 보류와 불합격은 바로 정한다. */
function Opinion({ a, again }: { a: Applicant; again?: boolean }) {
  const demo = useDemo();
  const { workplace: w, role } = demo;
  const director = roleName(demo, "소장");
  // 부서마다 쓰는 시간대가 달라, 부서를 고르면 그 부서의 시간대 중 답에서 가능하다고 한 것만 남긴다.
  const [pickedDept, setDept] = useState(a.request?.dept ?? "");
  const optionsIn = (d?: string) => !a.answers ? shiftsOf(w, d) : shiftsOf(w, d).filter((s) => a.answers?.shifts.includes(s.id) && !a.answers.cannotReach.includes(s.id));
  const options = optionsIn(pickedDept || a.dept);
  const [result, setResult] = useState<"합격" | "보류" | "불합격" | "">(again ? "합격" : "");
  const [shift, setShift] = useState(a.request?.shift ?? options.find((s) => hasSeat(w, a.id, s.id))?.id ?? options[0]?.id ?? "");
  // 고르지 않았으면 지원 부서, 없으면 그 시간대에 자리가 있는 부서를 먼저 보여 준다.
  const dept = pickedDept || a.dept || seatDept(w, a.id, shift) || (w.departments.find((d) => shiftsOf(w, d.id).some((s) => s.id === shift)) ?? w.departments[0]).id;
  const pickDept = (d: string) => { const list = optionsIn(d); setDept(d); if (!list.some((s) => s.id === shift)) setShift(list[0]?.id ?? ""); };
  const [trainOn, setTrainOn] = useState(a.request?.trainOn ?? "");
  const startsOn = trainOn ? (trainOn === a.request?.trainOn && a.request.startsOn) || defaultStart(trainOn, w.today) : a.request?.startsOn ?? null;
  const [reason, setReason] = useState("");
  const swap = activeSwapOf(a.id, w);
  const seat = shift !== "" && hasSeat(w, a.id, shift, dept);
  const boss = role === "소장";
  // 빈자리가 없으면 어떻게 할지 고른 뒤에만 합격을 정할 수 있다. 0은 나중에 맞추기, 1은 정원을 넘겨 함께 일하기다.
  const [noSeat, setNoSeat] = useState(a.request?.overOk ? 1 : -1);
  const full = result === "합격" && shift !== "" && !seat;
  const at = seatAt(w, { dept, shift });
  const movers = full ? swapsForHire({ dept, shift, applicantId: a.id }, w) : [];
  const asked = w.staff.find((p) => p.id === swap?.staffId)?.name;
  const place = placeName(w, dept, shift);
  function submit() {
    const stamp = stampNow();
    const text = reason.trim();
    if (result === "합격") {
      const r = { shift, dept, trainOn: trainOn || undefined, startsOn, overOk: full && noSeat === 1 ? true : undefined, reason: text };
      if (boss) updateWorkplace(accept(a.id, r, stamp), { kind: "결정", text: `${a.name} 님의 합격을 정함` });
      else updateWorkplace(askDirector(a.id, r, stamp), { kind: "결정", text: `${a.name} 님의 합격을 ${director}에게 확인 요청` });
    } else if (result) updateWorkplace(decline(a.id, result, text, stamp), { kind: "결정", text: `${a.name} 님을 ${withRo(result)} 정함` });
  }
  return (
    <section className="flex flex-col gap-5">
      {again && <p className="rounded-item border border-signal px-5 py-4">{a.trail?.[0]?.text}. 확인한 뒤 다시 요청해 주세요.</p>}
      <SectionTitle icon={ClipboardCheck}>{again ? "확인한 내용" : "내 의견"}</SectionTitle>
      {!again && <ChoiceGroup form label="결과" options={["합격", "보류", "불합격"] as const} value={result ? [result] : []} onPick={setResult} />}
      {result === "합격" && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-4">
            <label className="flex flex-col gap-1.5 text-label text-sub">부서
              <select value={dept} onChange={(e) => pickDept(e.target.value)} className={inputLook}><DeptOptions of={w.departments} /></select>
            </label>
            <label className="flex flex-col gap-1.5 text-label text-sub">시간대
              <select value={shift} onChange={(e) => setShift(e.target.value)} className={inputLook}><ShiftOptions of={options} /></select>
            </label>
            <label className="flex flex-col gap-1.5 text-label text-sub">교육 첫날 (비워 두면 나중에 정합니다)
              <DateInput value={trainOn} onDate={setTrainOn} className={inputLook} />
            </label>
          </div>
          {!shift && <p className="text-label text-signal">{deptName(w.departments, dept)}에는 이 지원자가 할 수 있다고 한 시간대가 없습니다.</p>}
          {trainOn && <p className="text-label text-sub">교육은 평일 5일입니다. {startsOn ? `발령일은 ${startsOn === defaultStart(trainOn, w.today) ? "교육이 끝난 다음 평일인 " : ""}${formatDayFull(startsOn)}로 자동으로 정합니다.` : "발령일은 나중에 정합니다."} 연휴나 개인 사유가 있으면 &ldquo;입사와 30일&rdquo;에서 고칠 수 있습니다.</p>}
          {full && (
            <div className="slide-in rounded-panel border border-signal px-6 pt-5 pb-3">
              <p className="pb-3 font-semibold">{place}에는 빈자리가 없습니다. 합격시키면 정원 {at?.need ?? 0}명보다 {(at?.filled ?? 0) + 1 - (at?.need ?? 0)}명 많아집니다.</p>
              <RadioList legend="자리는 어떻게 할까요?" value={noSeat} onPick={setNoSeat} items={[
                asked ? { title: `${asked} 님과 이야기를 이어서 자리 맞추기`, text: "합격 뒤에도 답을 적고 옮기는 날을 정할 수 있습니다." }
                  : movers.length ? { title: "합격 뒤에 옮길 사람 정하기", text: `${movers.map((m) => `${m.staff.name} 님(${m.toDept ? placeName(w, m.toDept, m.to) : shiftName(w.shifts, m.to)} 희망)`).join(", ")}이 옮기고 싶어 합니다. 물어보고 옮기는 날을 정할 때까지 오늘 할 일에 남습니다.` }
                    : { title: "합격 뒤에 자리 다시 맞추기", text: "옮기고 싶다는 근무자가 지금은 없습니다. 정할 때까지 오늘 할 일에 남습니다." },
                { title: "정원을 넘겨 함께 일하기", text: "다른 시간대의 빈자리는 그대로 남습니다. 자리가 나면 그때 옮길 수 있습니다." },
              ]} />
              <Link href={`/match/${a.id}`} className="inline-flex min-h-11 items-center text-label underline">합격 전에 자리부터 맞추기</Link>
            </div>
          )}
        </motion.div>
      )}
      <Reason value={reason} onChange={setReason} label={again ? "무엇을 확인했나요?" : undefined} />
      {!result && <p className="text-label text-sub">결과를 고르고 이유를 적으면 정할 수 있습니다.</p>}
      <FormActions>
        {again && <Button tone="secondary" icon={RotateCcw} onClick={() => updateWorkplace(cancelRequest(a.id, stampNow()), { kind: "결정", text: `${a.name} 님의 확인 요청을 거둠` })}>요청 취소</Button>}
        <Button icon={result === "합격" && !boss ? Send : Check} disabled={!result || !usable(reason) || (full && noSeat < 0) || (result === "합격" && !shift)} onClick={submit}>
          {!result ? "결정" : result === "합격" && !boss ? again ? "다시 요청" : `${director} 확인 요청` : `${result} 결정`}
        </Button>
      </FormActions>
    </section>
  );
}

function Waiting({ a }: { a: Applicant }) {
  const director = roleName(useDemo(), "소장");
  return (
    <section className="flex flex-col items-start gap-4">
      <p className="text-sub">{director}의 답이 오면 오늘 할 일에 알려 드립니다. 위에서 {withRo(director)} 바꾸면 이어서 결정해 볼 수 있습니다.</p>
      <Button tone="secondary" icon={RotateCcw} onClick={() => updateWorkplace(cancelRequest(a.id, stampNow()), { kind: "결정", text: `${a.name} 님의 확인 요청을 거둠` })}>요청 취소</Button>
    </section>
  );
}

function Director({ a }: { a: Applicant }) {
  const demo = useDemo();
  const { workplace: w } = demo;
  const [note, setNote] = useState("");
  const r = a.request!;
  return (
    <section className="flex flex-col gap-5">
      <SectionTitle icon={ClipboardCheck}>어떻게 할까요?</SectionTitle>
      <Reason label="남길 말" value={note} onChange={setNote} />
      <FormActions>
        <Button tone="secondary" icon={RotateCcw} disabled={!usable(note)} onClick={() => updateWorkplace(askRecheck(a.id, note.trim(), stampNow()), { kind: "결정", text: `${a.name} 님을 다시 확인해 달라고 함` })}>다시 확인 요청</Button>
        <Button icon={Check} disabled={!usable(note)} onClick={() => updateWorkplace(accept(a.id, { ...r, reason: note.trim() }, stampNow()), { kind: "결정", text: `${a.name} 님의 합격을 승인함` })}>승인</Button>
      </FormActions>
      <p className="text-note text-sub">남긴 말은 결정 기록에 그대로 저장됩니다. {!hasSeat(w, a.id, r.shift, r.dept ?? a.dept) && (r.overOk ? "승인하면 정원을 넘겨 함께 일합니다." : `빈자리가 없는 시간대입니다. 승인하면 누가 옮길지 정하는 일이 ${roleName(demo, "부소장")}의 할 일에 올라갑니다.`)}</p>
    </section>
  );
}

function Decided({ a }: { a: Applicant }) {
  const { workplace: w } = useDemo();
  const o = a.outcome!;
  const hire = w.hires.find((h) => h.applicantId === a.id);
  const over = hire && !hire.left ? seatAt(w, hire)?.over : 0;
  return (
    <motion.section initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="flex flex-col items-start gap-5 rounded-panel bg-ink p-7 max-sm:p-5 text-white">
      <div>
        <h2 className="flex items-center gap-2 text-title font-bold"><Check aria-hidden className="size-6" />{o.result}</h2>
        <p className="text-on-ink-sub">{o.reason}</p>
      </div>
      <p>{o.result === "합격" && hire ? `${placeName(w, hire.dept, hire.shift)}에 배치하고 교육과 발령을 준비합니다.${over ? ` 지금은 정원보다 ${over}명 많습니다.` : ""}` : o.notifiedOn ? `${formatDay(o.notifiedOn)}에 결과를 알렸습니다.` : "결과를 알린 뒤 7일 안에 지원 서류를 지웁니다."}</p>
      <div className="flex flex-wrap gap-2">
        {hire && <ButtonLink tone="inverse" icon={Sprout} href={`/joining?who=${hire.id}`}>입사 준비</ButtonLink>}
        {hire && over ? <ButtonLink tone="inverse" icon={ArrowLeftRight} href={`/match/${a.id}`}>자리 맞추기</ButtonLink> : null}
        {!o.notifiedOn && a.interview?.attended && ["합격", "보류", "불합격"].includes(o.result) && <ButtonLink tone="inverse" icon={MessageSquare} href="/results">결과 안내</ButtonLink>}
      </div>
    </motion.section>
  );
}
