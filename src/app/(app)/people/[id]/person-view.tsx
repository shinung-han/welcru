"use client";

import { ArrowLeftRight, CalendarClock, ClipboardCheck, Clock, GitCompareArrows, NotebookPen, PenLine, Phone, Smartphone } from "lucide-react";
import Link from "next/link";
import { answerFacts } from "@/components/answer-facts";
import { Button, ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { SlotPicker } from "@/components/slot-picker";
import { formatDay, formatStamp } from "@/domain/dates";
import { daysSinceInterview, formatSlot } from "@/domain/interview";
import { activeSwapOf, matchApplicant, unclearItems, type Match } from "@/domain/matching";
import { explainNoSeat } from "@/domain/next-step";
import { shiftsWithHours } from "@/domain/shift-name";
import { REVIEW_ITEMS, type Applicant, type Workplace } from "@/domain/types";
import { proposeInterview, setWaiting } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

function titleOf(a: Applicant, m: Match, w: Workplace): string {
  if (a.outcome) return a.outcome.result === "합격" ? `${a.name} 님은 합격했습니다` : `${a.name} 님은 ${a.outcome.result}로 정리했습니다`;
  if (a.request) return a.request.status === "확인 요청" ? `${a.name} 님은 소장의 확인을 기다리고 있습니다` : `${a.name} 님은 다시 확인이 필요합니다`;
  if (a.interview?.attended) return `${a.name} 님은 결정을 기다리고 있습니다`;
  if (a.interview) return `${a.name} 님은 ${formatDay(a.interview.on)}에 면접을 봅니다`;
  switch (m.status) {
    case "바로 배치 가능": return `${a.name} 님은 ${shiftsWithHours(w.shifts, m.shifts)}에 바로 배치할 수 있습니다`;
    case "자리 조정 필요": return `${a.name} 님은 근무자가 옮기면 배치할 수 있습니다`;
    case "답을 기다리는 중": return `${a.name} 님의 답을 기다리고 있습니다`;
    default: return `${a.name} 님에게 지금 맞는 자리가 없습니다`;
  }
}

export function PersonView({ id }: { id: string }) {
  const w = useWorkplace();
  const a = w.applicants.find((x) => x.id === id);
  const back = { href: "/people", label: "지원자" };
  if (!a || a.erased) return <PageTitle back={back} title={a ? "정보를 지운 지원자입니다" : "지원자를 찾을 수 없습니다"}>{a ? "정한 날이 되어 이름과 연락처, 지원 내용을 모두 지웠습니다." : "처음 상태로 되돌렸거나 지운 지원자입니다."}</PageTitle>;

  const m = matchApplicant(a, w);
  const past = w.pastRecords.find((p) => p.id === a.pastId);
  const unclear = unclearItems(a);
  const met = a.interview?.attended;
  const swap = activeSwapOf(a.id, w);
  const open = !a.outcome && !a.request;
  const needsSeat = open && m.status === "자리 조정 필요" && swap?.status !== "승인";
  return (
    <>
      <PageTitle back={back} title={titleOf(a, m, w)}>
        {open && met && `${formatDay(a.interview!.on)}에 면접을 봤고 ${daysSinceInterview(a, w.today)}일이 지났습니다. `}
        {open && !a.interview && m.status === "맞는 자리 없음" && explainNoSeat(m, w)}
        {open && m.status === "답을 기다리는 중" && "질문 5가지를 보냈고 아직 답하지 않았습니다."}
        {unclear.length > 0 && `통화로 ${unclear.join("과 ")}을 확인해 주세요.`}
        {a.outcome && !a.outcome.notifiedOn && met && "본인에게 아직 결과를 알리지 않았습니다."}
      </PageTitle>
      <div className="-mt-3 flex flex-wrap gap-2">
        {unclear.length > 0 && <ButtonLink icon={Phone} href={`/call/${a.id}`}>통화하러 가기</ButtonLink>}
        {!a.answers && <ButtonLink icon={Smartphone} href={`/phone/questions/${a.id}`}>지원자 휴대폰에서 답해 보기</ButtonLink>}
        {needsSeat && <ButtonLink icon={ArrowLeftRight} href={`/match/${a.id}`}>자리 맞추기</ButtonLink>}
        {met && (a.review || a.request || a.outcome) && <ButtonLink tone={needsSeat || a.outcome ? "secondary" : "primary"} icon={ClipboardCheck} href={`/review/${a.id}`}>{a.outcome ? "결정 기록 보기" : "결정하기"}</ButtonLink>}
        {a.interview && a.interview.attended !== false && !a.outcome && <ButtonLink tone={met && !a.review ? "primary" : "secondary"} icon={NotebookPen} href={`/interview/${a.id}`}>{a.review ? "면접 메모 고치기" : "면접 메모 적기"}</ButtonLink>}
        {met && a.review && <ButtonLink tone="secondary" icon={GitCompareArrows} href={`/compare?shift=${a.answers?.shifts[0] ?? ""}`}>다른 지원자와 비교</ButtonLink>}
        {a.answers && open && !met && <ButtonLink tone="secondary" icon={PenLine} href={`/phone/questions/${a.id}`}>답 고치기</ButtonLink>}
        {open && m.status === "맞는 자리 없음" && (
          <Button tone={a.waiting ? "secondary" : "primary"} icon={Clock} onClick={() => updateWorkplace(setWaiting(a.id, !a.waiting), { kind: "지원자", text: `${a.name} 님을 대기 명단${a.waiting ? "에서 뺌" : "에 둠"}` })}>
            {a.waiting ? "대기 명단에서 빼기" : "대기 명단에 두기"}
          </Button>
        )}
      </div>
      <div className="grid grid-cols-1 items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <div className="flex flex-col gap-9">
          <section className="flex flex-col gap-2">
            <h2 className="text-section font-bold">본인이 알려준 조건</h2>
            {a.answers ? <Facts items={answerFacts(a, w)} /> : <p className="text-sub">아직 답이 없습니다.</p>}
          </section>
          {open && !met && a.answers && (
            <section className="flex flex-col gap-3">
              <h2 className="flex items-center gap-2 text-section font-bold"><CalendarClock aria-hidden className="size-[19px]" />면접 시간</h2>
              {a.interview && (
                <p>
                  {formatSlot(a.interview)}. {{ 참석: "온다고 답했습니다.", 기다림: "답을 기다리고 있습니다.", "보내기 전": "문자를 아직 보내지 않았습니다." }[a.interview.reply]}{" "}
                  {a.interview.reply === "보내기 전" && <Link href="/messages" className="inline-block py-1 underline">문자 확인하기</Link>}
                </p>
              )}
              <SlotPicker w={w} label={a.interview ? "다른 시간 제안하기" : "시간을 고르면 제안 문자를 준비합니다"} onPick={(slot) => updateWorkplace(proposeInterview(a.id, slot), { kind: "지원자", text: `${a.name} 님에게 ${formatSlot(slot)} 면접을 제안하는 문자를 준비함` })} />
            </section>
          )}
          {a.review && (
            <section className="flex flex-col gap-3">
              <h2 className="text-section font-bold">면접 메모</h2>
              <p className="rounded-item bg-fill px-5 py-4 text-label">{a.review.memo}</p>
              <dl>
                {REVIEW_ITEMS.map((k) => {
                  const { score, why } = a.review!.scores[k];
                  return (
                    <div key={k} className="grid grid-cols-[104px_44px_minmax(0,1fr)] gap-3 border-b border-line py-2.5 text-label">
                      <dt className="text-sub">{k}</dt>
                      <dd className="font-semibold">{score ? `${score}점` : ""}</dd>
                      <dd className={score ? "" : "text-signal"}>{score ? why || "이유를 적지 않음" : "묻지 못했습니다"}</dd>
                    </div>
                  );
                })}
              </dl>
              <p className="text-note text-sub">점수와 이유는 {a.review.by}이 적었습니다.</p>
            </section>
          )}
        </div>
        <div className="flex flex-col gap-9">
          <section className="flex flex-col gap-2">
            <h2 className="text-section font-bold">지원서</h2>
            <Facts
              items={[
                { label: "연락처", value: a.phone },
                { label: "적은 내용", value: a.note || "없음" },
                { label: "공고", value: w.postings.find((p) => p.id === a.postingId)?.name ?? "없음" },
                ...(a.keepConsent === undefined ? [] : [{ label: "정보 보관", value: a.keepConsent ? "6개월 동의" : "동의하지 않음" }]),
              ]}
            />
          </section>
          {past && (
            <section className="flex flex-col gap-1 rounded-panel bg-fill px-7 py-6">
              <h2 className="text-section font-bold">{past.appliedOn.slice(0, 4)}년 {Number(past.appliedOn.slice(5, 7))}월에도 지원했습니다</h2>
              <Facts items={[{ label: "결과", value: past.result }, { label: "이유", value: past.reason }]} />
              <p className="text-note text-sub">본인이 동의해 {formatDay(past.keepUntil)}까지 보관하는 기록입니다.</p>
            </section>
          )}
          {a.trail && a.trail.length > 0 && (
            <section>
              <h2 className="pb-2 text-section font-bold">지난 기록</h2>
              <Trail a={a} today={w.today} />
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export function Trail({ a, today }: { a: Applicant; today: string }) {
  return (
    <ol>
      {a.trail?.map((t, i) => (
        <li key={`${t.at}${i}`} className="border-b border-line py-2.5 text-label">
          <span className="flex justify-between gap-3 text-note text-sub"><span>{t.who}</span><span>{formatStamp(t.at, today)}</span></span>
          {t.text}
        </li>
      ))}
    </ol>
  );
}
