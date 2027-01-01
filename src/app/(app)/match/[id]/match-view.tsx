"use client";

import { isAutoStart } from "@/domain/onboarding";
import { ArrowRight, CalendarCheck, Check, ClipboardCheck, Hourglass, LayoutGrid, MessageCircle, PenLine, RotateCcw, Save, Sprout, UserRound, Users, UserX, X } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/button";
import { DateInput } from "@/components/date-input";
import { PageTitle } from "@/components/page-title";
import { RadioList } from "@/components/radio-list";
import { RollText } from "@/components/roll";
import { SendBox } from "@/components/send-box";
import { inputLook } from "@/components/text-field";
import { addDays, formatDay, formatHours } from "@/domain/dates";
import { deptName, hoursOf, placeName, timesOf, wantText } from "@/domain/department";
import { withRo } from "@/domain/josa";
import { activeSwapOf, matchApplicant, pendingSwaps, swapDraft, swapsForHire, type Swap } from "@/domain/matching";
import { explainNoSeat } from "@/domain/next-step";
import { countSeats, openPlaces, planOf, seatAt, totalGap, type Plan } from "@/domain/seats";
import { shiftName } from "@/domain/shift-name";
import { moveDateProblem } from "@/domain/transfer";
import type { Applicant, Hire, Place, SwapCase, Workplace } from "@/domain/types";
import { answerMove, approveSwap, askToMove, cancelSwap, draftMessage, markSent, setHirePlace, setOverOk, setSwapDate, setWaiting } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

/** 자리를 맞추는 사람. 합격한 뒤에는 hire가 있고, 지원 정보를 지웠으면 a가 없다. */
type Who = { id: string; name: string; phone?: string; a?: Applicant; hire?: Hire };
const backOf = ({ hire }: Who) => hire ? { href: `/joining?who=${hire.id}`, label: "입사와 30일" } : { href: "/people?status=자리+조정+필요", label: "지원자" };

export function MatchView({ id }: { id: string }) {
  const w = useWorkplace();
  const found = w.applicants.find((x) => x.id === id);
  const a = found?.erased ? undefined : found;
  const hire = w.hires.find((h) => h.applicantId === id && !h.left);
  const who: Who = { id, name: hire?.name ?? a?.name ?? "", phone: a?.phone, a, hire };
  const back = backOf(who);
  if (!a && !hire) return <PageTitle back={back} title="지원자를 찾을 수 없습니다">처음 상태로 되돌렸거나 지운 지원자입니다.</PageTitle>;

  const active = activeSwapOf(id, w);
  if (active) return <Progress key={active.id + active.status} who={who} c={active} w={w} />;
  if (hire) return <Hired who={who} h={hire} w={w} />;
  if (!a) return null;
  if (a.waiting) {
    return (
      <>
        <PageTitle back={back} title={`${a.name} 님을 대기 명단에 두었습니다`}>지원 내용은 {wantText(w, a)}입니다. 자리가 나면 지원자 목록의 상태가 바뀝니다.</PageTitle>
        <div><Button tone="secondary" icon={RotateCcw} onClick={() => updateWorkplace(setWaiting(a.id, false), { kind: "지원자", text: `${a.name} 님을 대기 명단에서 뺌` })}>대기 해제</Button></div>
      </>
    );
  }
  const m = matchApplicant(a, w);
  if (m.status !== "자리 조정 필요") {
    return (
      <>
        <PageTitle back={back} title={m.status === "바로 배치 가능" ? `${a.name} 님은 자리를 조정하지 않아도 됩니다` : m.status === "결과 정해짐" ? `${a.name} 님은 이미 결과를 정했습니다` : `${a.name} 님과 맞출 자리가 지금은 없습니다`}>
          {m.status === "바로 배치 가능" && `${deptName(w.departments, a.dept)} ${hoursOf(w, a.dept, m.shifts)}에 빈자리가 있습니다.`}
          {m.status === "맞는 자리 없음" && `지원 내용은 ${wantText(w, a)}입니다. ${explainNoSeat(m, w)}`}
          {m.status === "답을 기다리는 중" && "먼저 근무 조건을 확인해야 합니다."}
        </PageTitle>
        <div><ButtonLink icon={UserRound} href={`/people/${a.id}`}>지원자 정보</ButtonLink></div>
      </>
    );
  }
  return <Choose key={m.swaps.map((s) => s.staff.id).join()} who={who} swaps={m.swaps} at={{ dept: m.swaps[0].staff.dept, shift: m.swaps[0].from }} w={w} />;
}

/** 합격이 정해진 사람. 정원을 넘지 않으면 할 일이 없고, 넘으면 어떻게 할지 고른다. */
function Hired({ who, h, w }: { who: Who; h: Hire; w: Workplace }) {
  const place = placeName(w, h.dept, h.shift);
  const seat = seatAt(w, h);
  const back = backOf(who);
  if (!seat?.over || h.overOk) {
    return (
      <>
        <PageTitle back={back} title={seat?.over ? `${h.name} 님은 정원을 넘겨 ${place}에서 함께 일합니다` : `${h.name} 님의 자리는 ${withRo(place)} 맞춰졌습니다`}>
          {seat?.over ? `${place}는 정원 ${seat.need}명보다 ${seat.over}명 많습니다. 다른 자리가 나거나 옮기고 싶어 하는 사람이 생기면 다시 맞출 수 있습니다.` : `${place} 정원 ${seat?.need ?? 0}명 중 ${seat?.filled ?? 0}명이 채워졌습니다.`}
        </PageTitle>
        <div className="flex flex-wrap gap-2">
          <ButtonLink icon={Sprout} href={back.href}>입사 준비</ButtonLink>
          {h.overOk && seat?.over ? <Button tone="secondary" icon={RotateCcw} onClick={() => updateWorkplace(setOverOk(h.id, false), { kind: "배치", text: `${h.name} 님의 자리를 다시 맞추기로 함` })}>다시 맞추기</Button> : null}
        </div>
      </>
    );
  }
  const swaps = swapsForHire(h, w);
  return <Choose key={swaps.map((s) => s.staff.id).join()} who={who} swaps={swaps} at={h} w={w} />;
}

type Choice = { title: string; text: string; body: ReactNode };

function Choose({ who, swaps, at, w }: { who: Who; swaps: Swap[]; at: Place; w: Workplace }) {
  const { id, name, phone, a, hire } = who;
  const [i, setI] = useState(0);
  const [sentTo, setSentTo] = useState(false);
  const goal = (s: Swap) => (s.toDept ? placeName(w, s.toDept, s.to) : shiftName(w.shifts, s.to));
  const place = placeName(w, at.dept, at.shift);
  const others = pendingSwaps(w).filter((c) => c.applicantId !== id);
  const open = openPlaces(w, planOf(others, w.hires)).filter((p) => !a?.dept || p.dept.id === a.dept);
  const after = (s: Swap) => seatAt(w, { dept: s.toDept ?? s.staff.dept, shift: s.to }, planOf([...others, { ...swapDraft(s), applicantId: id }], w.hires))!;
  const hours = (s: Swap) => formatHours(timesOf(w, s.toDept ?? s.staff.dept).find((x) => x.id === s.to)!);
  const seat = seatAt(w, at)!;
  const over = hire ? seat.over : seat.filled + 1 - seat.need;
  const places = open.map((s) => placeName(w, s.dept.id, s.shift.id));

  const hold = () => updateWorkplace(setWaiting(id, true), { kind: "지원자", text: `${name} 님을 대기 명단에 둠` });

  const choices: Choice[] = [
    ...swaps.map((s): Choice => ({
      title: `${s.staff.name} 님에게 ${goal(s)}로 옮길지 물어보기`,
      text: `${Number(s.staff.wish!.saidOn.slice(5, 7))}월에 희망을 말했습니다. 옮기면 ${placeName(w, s.toDept ?? s.staff.dept, s.to)} 빈자리는 ${after(s).gap}명이 되고 ${place}는 정원에 맞습니다.`,
      body: (
        <SendBox
          key={s.staff.id} name={s.staff.name}
          text={`${s.staff.name} 님, 전에 ${goal(s)} 근무(${hours(s)})를 희망한다고 말씀해 주셨는데 지금도 같은 생각이신가요? 아직 확정된 것은 아닙니다. 답을 주시면 옮기는 날을 함께 상의드리겠습니다. 답장이나 전화로 편하게 알려 주세요.`}
          onSent={() => updateWorkplace(askToMove({ applicantId: id, ...swapDraft(s) }), { kind: "배치", text: `${s.staff.name} 님에게 ${goal(s)}로 옮길지 물어봄` })}
        />
      ),
    })),
    ...(hire || a?.interview?.attended ? [{
      title: `정원을 넘겨 ${place}에서 함께 일하기`,
      text: `${place}는 정원 ${seat.need}명보다 ${over}명 많아집니다. 다른 시간대의 빈자리는 그대로 남습니다. 자리가 나면 그때 옮길 수 있습니다.`,
      body: hire
        ? <Button icon={Users} onClick={() => updateWorkplace(setOverOk(hire.id, true), { kind: "배치", text: `${name} 님이 정원을 넘겨 ${place}에서 일하기로 함` })}>정원 초과로 정하기</Button>
        : <ButtonLink icon={ClipboardCheck} href={`/review/${id}`}>합격 결정</ButtonLink>,
    }] : []),
    ...(open.length ? [{
      title: `${name} 님에게 다른 시간대를 물어보기`,
      text: `${places.join(", ")}에는 빈자리가 있습니다.`,
      body: (
        <div className="flex flex-col gap-5">
          {sentTo ? (
            <div className="flex flex-wrap items-center gap-2"><span className="pr-2">보냈다고 표시했습니다. 답장이 오면 적어 주세요.</span>{!hire && <ButtonLink icon={PenLine} href={`/reply/${id}`}>답 기록</ButtonLink>}</div>
          ) : (
            <SendBox
              key="other" name={name} phone={phone}
              text={`${name} 님, ${hire ? "합격하신 뒤 자리를 맞추고 있습니다." : "지원해 주셔서 감사합니다."} 지금은 ${open.map((s) => `${placeName(w, s.dept.id, s.shift.id)}(${formatHours(s.shift)})`).join(", ")}에 자리가 있습니다. 이 중 가능한 시간대가 있으시면 답장 부탁드립니다.`}
              onSent={(text) => {
                updateWorkplace((x) => {
                  if (!a) return x;
                  const y = draftMessage(id, "다른 시간대 묻기", { text })(x);
                  return markSent(y.messages.at(-1)!.id, text, stampNow())(y);
                }, { kind: "문자", text: `${name} 님에게 다른 시간대를 물었다고 표시함` });
                setSentTo(true);
              }}
            />
          )}
          {hire && !hire.staffId && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-full text-label text-sub">옮겨도 된다고 하면 새 자리를 누르세요.</span>
              {open.map((p) => { const to = placeName(w, p.dept.id, p.shift.id); return <Button key={to} tone="secondary" icon={ArrowRight} onClick={() => updateWorkplace(setHirePlace(hire.id, { dept: p.dept.id, shift: p.shift.id }), { kind: "배치", text: `${name} 님의 자리를 ${withRo(to)} 바꿈` })}>{to}</Button>; })}
            </div>
          )}
          {hire?.staffId && <p className="text-label text-sub">이미 일하는 직원입니다. 옮기기로 하면 <Link href={`/staff/${hire.staffId}`} className="text-ink underline">직원 정보</Link>에서 이동을 등록합니다.</p>}
        </div>
      ),
    }] : []),
    ...(hire ? [] : [{
      title: `${place}에 자리가 날 때까지 대기 명단에 두기`,
      text: "언제든 다시 결정할 수 있습니다.",
      body: (
        <SendBox
          key="wait" name={name} phone={phone} sentLabel="보냈음, 대기"
          text={`${name} 님, 지원해 주셔서 감사합니다. 희망하신 ${shiftName(w.shifts, at.shift)} 시간대에는 지금 빈자리가 없습니다. 자리가 나면 먼저 연락드려도 괜찮으실까요?`}
          onSent={hold}
        >
          <Button tone="onFill" icon={Hourglass} onClick={hold}>문자 없이 대기</Button>
        </SendBox>
      ),
    }]),
  ];
  const first = swaps[0];
  const target = first && seatAt(w, { dept: first.toDept ?? first.staff.dept, shift: first.to }, planOf(others, w.hires))!;
  const cur = choices[i] ?? choices[0];

  return (
    <>
      <PageTitle
        back={backOf(who)}
        phoneTitle={hire ? undefined : `${name} 님이 일할 ${place} 빈자리가 없습니다`}
        title={hire ? `${name} 님이 ${hire.staffId ? "들어와" : "들어오면"} ${place}가 정원보다 ${over}명 ${hire.staffId ? "많습니다" : "많아집니다"}`
          : `${a?.dept ? `${deptName(w.departments, a.dept)}에 지원한 ` : ""}${name} 님은 ${hoursOf(w, a!.dept, a!.answers!.shifts)} 근무만 가능한데 지금 ${place}에는 빈자리가 없습니다`}
      >
        <p className="pt-2">
          {a?.request && `합격 승인을 기다리는 지원자입니다. 이대로 승인되면 ${place}는 정원보다 ${over}명 많아집니다. `}
          {hire && !hire.staffId && `${hire.startsOn ? `${formatDay(hire.startsOn)} 발령부터` : "발령부터"} ${place} 인원으로 셉니다. 교육 기간에는 자리를 채우지 않습니다. `}
          {first ? `${place}에서 일하는 ${first.staff.name} 님이 ${goal(first)}(${hours(first)})로 옮기고 싶다고 했습니다. 그 자리는 ${target.gap}명이 부족합니다.` : "옮기고 싶다고 말한 근무자는 지금 없습니다."}
          <span className="block text-label">{first?.toDept ? "본인이 다른 부서를 희망한다고 말해 부서를 넘어 찾았습니다." : "부서를 넘는 이동은 본인이 희망한 경우에만 찾습니다."}</span>
        </p>
      </PageTitle>
      <RadioList legend="어떻게 할까요?" items={choices} value={i} onPick={(n) => { setI(n); setSentTo(false); }} />
      <section className="max-w-[640px]" role="status">{cur.body}</section>
      <div><Link href={hire ? backOf(who).href : "/people"} className="inline-flex min-h-11 items-center text-sub underline">나중에 결정하기</Link></div>
    </>
  );
}

function Progress({ who, c, w }: { who: Who; c: SwapCase; w: Workplace }) {
  const { name, a, hire } = who;
  const person = w.staff.find((p) => p.id === c.staffId);
  const staff = person?.name ?? "근무자";
  const fromDept = c.fromDept ?? person?.dept;
  const [from, to] = [placeName(w, fromDept, c.from), placeName(w, c.toDept ?? fromDept, c.to)];
  const booked = c.on ?? hire?.startsOn ?? null;
  const reserved = c.status === "승인" && hire;
  const [title, text] = {
    "묻는 중": [`${staff} 님의 답을 기다리고 있습니다`, `${to}로 옮길지 물어봤습니다. 답을 들으면 아래에서 골라 주세요. 동의해도 ${hire ? "옮기는 날을 정하기" : "관리자가 승인하기"} 전에는 아무것도 바뀌지 않습니다.`],
    동의: [`${staff} 님이 ${to}로 옮기는 데 동의했습니다`, hire
      ? `옮기는 날을 정하면 이동을 예약합니다. 그 전날까지는 ${from}에서 일하고 그날이 되면 저절로 옮겨집니다.`
      : `승인하면 ${name} 님이 합격할 때 이동이 예약됩니다. 옮기는 날은 ${name} 님의 발령일로 잡힙니다. 그때 바꿀 수도 있습니다.`],
    "상담 원함": [`${staff} 님이 먼저 이야기하고 싶어 합니다`, "전화나 면담으로 이야기한 뒤 정한 답을 골라 주세요."],
    승인: reserved
      ? [booked ? `${staff} 님은 ${formatDay(booked)}부터 ${to}에서 일합니다` : `${staff} 님의 이동은 발령일에 맞춰 예약했습니다`,
        c.on ? `전날까지는 ${from}에서 일합니다. 따로 정한 날짜라 ${name} 님의 발령일이 바뀌어도 그대로입니다.` : `전날까지는 ${from}에서 일합니다. ${name} 님의 발령일이 바뀌면 함께 바뀝니다.`]
      : [`${staff} 님의 이동을 승인했습니다`, `${name} 님이 합격하면 발령일에 맞춰 이동이 예약됩니다. 합격하지 않거나 입사를 포기하면 ${staff} 님도 옮기지 않습니다.`],
    거절: ["", ""],
    완료: ["", ""],
  }[c.status];
  // 이 조정이 없을 때와 있을 때를 견준다.
  const base = cancelSwap(c.id)(w);
  const plan = planOf([c], w.hires);
  const [before, after] = [totalGap(countSeats(base)), totalGap(countSeats(base, plan))];
  const answer = (status: Parameters<typeof answerMove>[1], t: string) => updateWorkplace(answerMove(c.id, status), { kind: "배치", text: `${staff} 님${t}` });
  const steps = ["의사 묻기", "본인 동의", hire ? "이동 예약" : "관리자 승인"];
  const done = { "묻는 중": 1, "상담 원함": 1, 동의: 2, 승인: 3, 거절: 0, 완료: 3 }[c.status];
  const settled = c.status === "동의" || c.status === "승인";
  return (
    <>
      <PageTitle back={backOf(who)} title={title}>{text}</PageTitle>
      <ol className="grid grid-cols-3 gap-2 max-sm:*:px-3">
        {steps.map((s, n) => (
          <li key={s} className={`rounded-item px-4 py-3 text-label font-semibold transition-colors duration-500 ${n < done ? "bg-ink text-white" : "bg-fill text-sub"}`}>
            {s}<span className="block text-note font-normal">{n < done ? "마침" : n === done ? "지금 차례" : "아직"}</span>
          </li>
        ))}
      </ol>
      {settled && (
        <section className="flex flex-col gap-4 rounded-panel bg-fill px-7 py-6 max-sm:p-5">
          <div>
            <h2 className="text-title font-bold"><RollText>{after < before ? `${hire ? `${staff} 님이 옮기면` : `${name} 님이 입사하면`} 빈자리가 ${before}명에서 ${after}명으로 줄어듭니다` : "빈자리 수는 그대로입니다"}</RollText></h2>
            {!hire && <p className="text-sub">{c.status === "승인" ? `아직 합격 전이라 배치판의 빈자리는 ${before}명 그대로 보입니다.` : "빈자리 수는 승인이 아니라 합격한 뒤에 바뀝니다."}</p>}
            {hire && <p className="text-sub">{c.status === "승인" ? "배치판에는 이미 예정으로 반영했습니다." : "이동을 예약하면 배치판에 예정으로 반영합니다."}</p>}
          </div>
          <dl className="grid gap-2 sm:grid-cols-2">
            {[{ dept: fromDept!, shift: c.from }, { dept: c.toDept ?? fromDept!, shift: c.to }].map((p) => <Change key={`${p.dept} ${p.shift}`} w={base} at={p} plan={plan} />)}
          </dl>
        </section>
      )}
      {hire && person && settled && <MoveDay key={`${c.status}${booked}`} c={c} h={hire} staff={staff} from={from} start={booked ?? ""} problemOf={(d) => moveDateProblem(person, d)} />}
      <div className="flex flex-wrap items-center gap-2">
        {c.status === "동의" && !hire && <Button icon={Check} onClick={() => updateWorkplace(approveSwap(c.id), { kind: "배치", text: `${staff} 님이 ${to}로 옮기는 것을 승인함` })}>승인</Button>}
        {(c.status === "묻는 중" || c.status === "상담 원함") && <Button icon={Check} onClick={() => answer("동의", "이 옮기는 데 동의함")}>동의</Button>}
        {c.status === "묻는 중" && <Button tone="secondary" icon={MessageCircle} onClick={() => answer("상담 원함", "이 먼저 이야기하고 싶다고 함")}>상담 원함</Button>}
        {(c.status === "묻는 중" || c.status === "상담 원함") && <Button tone="secondary" icon={UserX} onClick={() => answer("거절", "이 지금 자리에 있겠다고 함")}>거절</Button>}
        {c.status === "승인" && a && !hire && <ButtonLink icon={UserRound} href={`/people/${a.id}`}>{a.name} 님 정보</ButtonLink>}
        {c.status === "승인" && <ButtonLink tone="secondary" icon={LayoutGrid} href="/board">배치판</ButtonLink>}
        <Button tone="secondary" icon={X} onClick={() => updateWorkplace(cancelSwap(c.id), { kind: "배치", text: `${staff} 님의 자리 조정을 취소함` })}>{c.status === "승인" ? (hire ? "예약 취소" : "승인 취소") : "취소"}</Button>
      </div>
    </>
  );
}

/** 한 자리의 인원이 어떻게 바뀌는지 */
function Change({ w, at, plan }: { w: Workplace; at: Place; plan: Plan }) {
  const [a, b] = [seatAt(w, at), seatAt(w, at, plan)];
  if (!a || !b) return null;
  const state = (s: typeof a) => (s.over ? `${s.over}명 초과` : s.gap ? `${s.gap}명 부족` : "정원에 맞음");
  return (
    <div className="rounded-item bg-white px-5 py-3.5">
      <dt className="text-label text-sub">{placeName(w, at.dept, at.shift)}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2"><span className="text-sub">{a.filled} / {a.need}</span><ArrowRight aria-label="바뀐 뒤" className="size-4 self-center text-control" /><strong className="font-semibold">{b.filled} / {b.need}</strong><span className={`text-label ${b.gap || b.over ? "text-signal" : "text-sub"}`}>{state(b)}</span></dd>
    </div>
  );
}

/** 옮기는 날. 비우거나 발령일과 같으면 발령일을 따라간다. */
function MoveDay({ c, h, staff, from, start, problemOf }: { c: SwapCase; h: Hire; staff: string; from: string; start: string; problemOf: (d: string) => string }) {
  const [on, setOn] = useState(start);
  const own = on && on !== h.startsOn ? on : undefined;
  const problem = problemOf(on);
  const booked = c.status === "승인";
  const text = on ? `${formatDay(on)}부터` : "발령일에 맞춰";
  const note = !h.startsOn ? (on ? "" : `${h.name} 님의 발령일이 정해지면 그날 옮깁니다.`)
    : !on || on === h.startsOn ? `${h.name} 님의 발령일(${formatDay(h.startsOn)})과 같은 날입니다.${isAutoStart(h) ? " 발령일은 교육이 끝난 다음 평일로 자동으로 정했습니다." : ""}`
      : on > h.startsOn ? `${formatDay(h.startsOn)}부터 ${formatDay(addDays(on, -1))}까지는 두 사람이 ${from}에서 함께 일합니다.`
        : `${formatDay(on)}부터 ${formatDay(addDays(h.startsOn, -1))}까지는 ${from}에 한 명이 적습니다.`;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5 text-label text-sub">{staff} 님이 옮기는 날<DateInput value={on} onDate={setOn} className={inputLook} /></label>
        {booked
          ? <Button icon={Save} disabled={on === start || Boolean(problem)} onClick={() => updateWorkplace(setSwapDate(c.id, own), { kind: "배치", text: `${staff} 님의 이동을 ${text} 옮기는 것으로 고침` })}>저장</Button>
          : <Button icon={CalendarCheck} disabled={Boolean(problem)} onClick={() => updateWorkplace(approveSwap(c.id, own), { kind: "배치", text: `${staff} 님의 이동을 예약함: ${text}` })}>이동 예약</Button>}
      </div>
      <p role={problem ? "alert" : "status"} className={`text-label ${problem ? "text-signal" : "text-sub"}`}>{problem || note}</p>
    </section>
  );
}
