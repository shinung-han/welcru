"use client";

import { Check, Hourglass, LayoutGrid, MessageCircle, PenLine, RotateCcw, UserRound, UserX, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { RollText } from "@/components/roll";
import { SendBox } from "@/components/send-box";
import { formatHours } from "@/domain/dates";
import { deptName, placeName } from "@/domain/department";
import { activeSwapOf, matchApplicant, pendingSwaps, swapDraft, type Swap } from "@/domain/matching";
import { explainNoSeat } from "@/domain/next-step";
import { countSeats, openPlaces, planOf, totalGap } from "@/domain/seats";
import { shiftName, shiftsWithHours } from "@/domain/shift-name";
import type { Applicant, SwapCase, Workplace } from "@/domain/types";
import { answerMove, approveSwap, askToMove, cancelSwap, draftMessage, markSent, setWaiting } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

const back = { href: "/people?status=자리+조정+필요", label: "지원자" };

export function MatchView({ id }: { id: string }) {
  const w = useWorkplace();
  const a = w.applicants.find((x) => x.id === id);
  if (!a) return <PageTitle back={back} title="지원자를 찾을 수 없습니다">처음 상태로 되돌렸거나 지운 지원자입니다.</PageTitle>;

  const active = activeSwapOf(a.id, w);
  if (active) return <Progress a={a} c={active} w={w} />;
  if (a.waiting) {
    return (
      <>
        <PageTitle back={back} title={`${a.name} 님을 대기 명단에 두었습니다`}>자리가 나면 지원자 목록의 상태가 바뀝니다.</PageTitle>
        <div><Button tone="secondary" icon={RotateCcw} onClick={() => updateWorkplace(setWaiting(a.id, false), { kind: "지원자", text: `${a.name} 님을 대기 명단에서 뺌` })}>대기 해제</Button></div>
      </>
    );
  }
  const m = matchApplicant(a, w);
  if (m.status !== "자리 조정 필요") {
    return (
      <>
        <PageTitle back={back} title={m.status === "바로 배치 가능" ? `${a.name} 님은 자리를 조정하지 않아도 됩니다` : `${a.name} 님과 맞출 자리가 지금은 없습니다`}>
          {m.status === "바로 배치 가능" && `${shiftsWithHours(w.shifts, m.shifts)}에 빈자리가 있습니다.`}
          {m.status === "맞는 자리 없음" && explainNoSeat(m, w)}
          {m.status === "답을 기다리는 중" && "먼저 근무 조건을 확인해야 합니다."}
        </PageTitle>
        <div><ButtonLink icon={UserRound} href={`/people/${a.id}`}>지원자 정보</ButtonLink></div>
      </>
    );
  }
  return <Choose key={m.swaps.map((s) => s.staff.id).join()} a={a} swaps={m.swaps} w={w} />;
}

type Choice = { title: string; result: string; to: string; phone?: string; message: string; sentLabel?: string; run: (text: string) => void };

function Choose({ a, swaps, w }: { a: Applicant; swaps: Swap[]; w: Workplace }) {
  const [i, setI] = useState(0);
  const [sentTo, setSentTo] = useState(false);
  const name = (id: string) => shiftName(w.shifts, id);
  const goal = (s: Swap) => (s.toDept ? placeName(w, s.toDept, s.to) : name(s.to));
  const from = name(swaps[0].from);
  const others = pendingSwaps(w).filter((c) => c.applicantId !== a.id);
  const open = openPlaces(w, planOf(others)).filter((p) => !a.dept || p.dept.id === a.dept);
  const gapAfter = (s: Swap) =>
    countSeats(w, planOf([...others, { staffId: s.staff.id, from: s.from, to: s.to, toDept: s.toDept }]), s.toDept ?? s.staff.dept).find((x) => x.shift.id === s.to)!;
  const hours = (id: string) => formatHours(w.shifts.find((s) => s.id === id)!);

  const choices: Choice[] = [
    ...swaps.map((s): Choice => ({
      title: `${s.staff.name} 님에게 ${goal(s)}로 옮길지 물어보기`,
      result: `${Number(s.staff.wish!.saidOn.slice(5, 7))}월에 희망을 말했습니다. 함께 배치하면 ${goal(s)} 빈자리는 ${gapAfter(s).gap}명이 되고, ${name(s.from)} 인원은 그대로입니다.`,
      to: s.staff.name,
      message: `${s.staff.name} 님, 전에 ${goal(s)} 근무(${hours(s.to)})를 희망한다고 말씀해 주셨는데 지금도 같은 생각이신가요? 아직 확정된 것은 아니며, 답을 주시면 자세히 상의드리겠습니다. 답장이나 전화로 편하게 알려 주세요.`,
      run: () => updateWorkplace(askToMove({ applicantId: a.id, ...swapDraft(s) }), { kind: "배치", text: `${s.staff.name} 님에게 ${goal(s)}로 옮길지 물어봄` }),
    })),
    {
      title: `${a.name} 님에게 다른 시간대를 물어보기`,
      result: `${open.map((s) => placeName(w, s.dept.id, s.shift.id)).join(", ")}에는 빈자리가 있습니다.`,
      to: a.name,
      message: `${a.name} 님, 지원해 주셔서 감사합니다. 지금은 ${open.map((s) => `${placeName(w, s.dept.id, s.shift.id)}(${formatHours(s.shift)})`).join(", ")}에 자리가 있습니다. 이 중 가능한 시간대가 있으시면 답장 부탁드립니다.`,
      phone: a.phone,
      run: (text) => {
        updateWorkplace((x) => {
          const y = draftMessage(a.id, "다른 시간대 묻기", { text })(x);
          return markSent(y.messages.at(-1)!.id, text, stampNow())(y);
        }, { kind: "문자", text: `${a.name} 님에게 다른 시간대를 물었다고 표시함` });
        setSentTo(true);
      },
    },
    {
      title: `${from}에 자리가 날 때까지 대기 명단에 두기`,
      result: "언제든 다시 결정할 수 있습니다.",
      to: a.name,
      message: `${a.name} 님, 지원해 주셔서 감사합니다. 희망하신 ${from} 시간대에는 지금 빈자리가 없습니다. 자리가 나면 먼저 연락드려도 괜찮으실까요?`,
      phone: a.phone,
      sentLabel: "보냈음, 대기",
      run: () => updateWorkplace(setWaiting(a.id, true), { kind: "지원자", text: `${a.name} 님을 대기 명단에 둠` }),
    },
  ];
  const cur = choices[i];
  const first = swaps[0];
  const target = countSeats(w, planOf(others), first.toDept ?? first.staff.dept).find((s) => s.shift.id === first.to)!;
  const dept = deptName(w.departments, first.staff.dept);

  return (
    <>
      <PageTitle back={back} title={`${a.name} 님은 ${shiftsWithHours(w.shifts, a.answers!.shifts)} 근무만 가능한데, 지금 ${from}에는 빈자리가 없습니다`}>
        <p className="pt-2">
          {dept} {from}에서 일하는 {first.staff.name} 님이 {goal(first)}({hours(first.to)})로 옮기고 싶다고 했습니다. {placeName(w, first.toDept ?? first.staff.dept, first.to)}는 {target.gap}명이 부족해서,{" "}
          {first.staff.name} 님이 옮기면 {a.name} 님이 {from}에 들어갈 수 있습니다.
          <span className="block text-label">{first.toDept ? "본인이 다른 부서를 희망한다고 말해 부서를 넘어 찾았습니다." : "부서를 넘는 이동은 본인이 희망한 경우에만 찾습니다."}</span>
        </p>
      </PageTitle>
      <fieldset>
        <legend className="mb-2 text-label font-semibold">어떻게 할까요?</legend>
        {choices.map((c, n) => (
          <label key={c.title} className="grid cursor-pointer grid-cols-[22px_minmax(0,1fr)] gap-x-3.5 border-b border-line py-4">
            <input type="radio" name="choice" checked={n === i} onChange={() => { setI(n); setSentTo(false); }} className="mt-0.5 size-5 accent-ink" />
            <span className="flex flex-col">
              <span className={n === i ? "font-semibold" : ""}>{c.title}</span>
              <span className="text-label text-sub">{c.result}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <section className="max-w-[640px]" role="status">
        {sentTo ? (
          <div className="flex flex-wrap items-center gap-2"><span className="pr-2">보냈다고 표시했습니다. 답장이 오면 적어 주세요.</span><ButtonLink icon={PenLine} href={`/reply/${a.id}`}>답 기록</ButtonLink></div>
        ) : (
          <SendBox key={i} name={cur.to} phone={cur.phone} text={cur.message} sentLabel={cur.sentLabel} onSent={cur.run}>
            {cur.sentLabel && <Button tone="secondary" icon={Hourglass} onClick={() => cur.run("")}>문자 없이 대기</Button>}
          </SendBox>
        )}
      </section>
      <div><Link href="/people" className="inline-flex min-h-11 items-center text-sub underline">나중에 결정하기</Link></div>
    </>
  );
}

function Progress({ a, c, w }: { a: Applicant; c: SwapCase; w: Workplace }) {
  const staff = w.staff.find((p) => p.id === c.staffId)?.name ?? "근무자";
  const [from, to] = c.toDept ? [placeName(w, c.fromDept, c.from), placeName(w, c.toDept, c.to)] : [shiftName(w.shifts, c.from), shiftName(w.shifts, c.to)];
  const [title, text] = {
    "묻는 중": [`${staff} 님의 답을 기다리고 있습니다`, `${to}로 옮길지 물어봤습니다. 답을 들으면 아래에서 골라 주세요. 동의해도 관리자가 승인하기 전에는 아무것도 바뀌지 않습니다.`],
    동의: [`${staff} 님이 ${to}로 옮기는 데 동의했습니다`, `승인하면 ${a.name} 님이 합격할 때 ${staff} 님은 ${to}로, ${a.name} 님은 ${from}로 함께 배치합니다.`],
    "상담 원함": [`${staff} 님이 먼저 이야기하고 싶어 합니다`, "전화나 면담으로 이야기한 뒤 정한 답을 골라 주세요."],
    승인: [`${staff} 님의 이동을 승인했습니다`, `${a.name} 님이 합격하고 입사하면 이동을 시작합니다. 합격하지 않거나 입사를 포기하면 ${staff} 님도 옮기지 않습니다.`],
    거절: ["", ""],
    완료: ["", ""],
  }[c.status];
  const [before, after] = [totalGap(countSeats(w)), totalGap(countSeats(w, planOf([c])))];
  const answer = (status: Parameters<typeof answerMove>[1], text: string) => updateWorkplace(answerMove(c.id, status), { kind: "배치", text: `${staff} 님${text}` });
  const steps = ["의사 묻기", "본인 동의", "관리자 승인"];
  const done = { "묻는 중": 1, "상담 원함": 1, 동의: 2, 승인: 3, 거절: 0, 완료: 3 }[c.status];
  return (
    <>
      <PageTitle back={back} title={title}>{text}</PageTitle>
      <ol className="grid grid-cols-3 gap-2">
        {steps.map((s, n) => (
          <li key={s} className={`rounded-item px-4 py-3 text-label font-semibold transition-colors duration-500 ${n < done ? "bg-ink text-white" : "bg-fill text-sub"}`}>
            {s}<span className="block text-note font-normal">{n < done ? "마침" : n === done ? "지금 차례" : "아직"}</span>
          </li>
        ))}
      </ol>
      {!a.outcome && after < before && (c.status === "동의" || c.status === "승인") && (
        <section className="flex flex-col gap-1 rounded-panel bg-fill px-7 py-6">
          <h2 className="text-title font-bold"><RollText>{`${a.name} 님이 입사하면 빈자리가 ${before}명에서 ${after}명으로 줄어듭니다`}</RollText></h2>
          <p className="text-sub">{c.status === "승인" ? `아직 합격 전이라 배치판의 빈자리는 ${before}명 그대로 보입니다.` : "승인만으로는 빈자리 수가 바뀌지 않고, 합격한 뒤에 바뀝니다."}</p>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {c.status === "동의" && <Button icon={Check} onClick={() => updateWorkplace(approveSwap(c.id), { kind: "배치", text: `${staff} 님이 ${to}로 옮기는 것을 승인함` })}>승인</Button>}
        {(c.status === "묻는 중" || c.status === "상담 원함") && <Button icon={Check} onClick={() => answer("동의", "이 옮기는 데 동의함")}>동의</Button>}
        {c.status === "묻는 중" && <Button tone="secondary" icon={MessageCircle} onClick={() => answer("상담 원함", "이 먼저 이야기하고 싶다고 함")}>상담 원함</Button>}
        {(c.status === "묻는 중" || c.status === "상담 원함") && <Button tone="secondary" icon={UserX} onClick={() => answer("거절", "이 지금 자리에 있겠다고 함")}>거절</Button>}
        {c.status === "승인" && <ButtonLink icon={UserRound} href={`/people/${a.id}`}>{a.name} 님 정보</ButtonLink>}
        {c.status === "승인" && <ButtonLink tone="secondary" icon={LayoutGrid} href="/board">배치판</ButtonLink>}
        <Button tone="secondary" icon={X} onClick={() => updateWorkplace(cancelSwap(c.id), { kind: "배치", text: `${staff} 님의 자리 조정을 취소함` })}>{c.status === "승인" ? "승인 취소" : "취소"}</Button>
      </div>
    </>
  );
}
