"use client";

import { withRo } from "@/domain/josa";
import { CalendarClock, ClipboardCheck, Clock, Ellipsis, FileText, GitCompareArrows, History, Hourglass, ListChecks, MessageSquare, NotebookPen, PenLine, RotateCcw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActButton } from "@/components/act-button";
import { ActDialog } from "@/components/act-dialog";
import { answerFacts } from "@/components/answer-facts";
import { Button, ButtonLink } from "@/components/button";
import { interviewState } from "@/components/interview-panels";
import { MoreMenu } from "@/components/more-menu";
import { usePhone } from "@/state/use-phone";
import { Tie, tie } from "@/components/tie";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { deptName, hoursOf } from "@/domain/department";
import { inputLook } from "@/components/text-field";
import { formatClock, formatDay, formatDayFull, formatStamp } from "@/domain/dates";
import { daysSinceInterview } from "@/domain/interview";
import { matchApplicant, unclearItems, type Match } from "@/domain/matching";
import { wasAsked } from "@/domain/messages";
import { explainNoSeat, nextStep, type Mode } from "@/domain/next-step";
import { REVIEW_ITEMS, type Applicant, type Workplace } from "@/domain/types";
import { canRemove, reopen, setApplicantDept, setWaiting } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { DeptOptions } from "@/components/options";

function titleOf(a: Applicant, m: Match, w: Workplace): string {
  if (a.outcome) return a.outcome.result === "합격" ? `${a.name} 님은 합격했습니다` : `${a.name} 님은 ${withRo(a.outcome.result)} 정리했습니다`;
  if (a.request) return a.request.status === "확인 요청" ? `${a.name} 님은 합격 승인을 기다리고 있습니다` : `${a.name} 님은 다시 확인이 필요합니다`;
  if (a.interview?.attended) return `${a.name} 님은 결정을 기다리고 있습니다`;
  if (a.later) return `${a.name} 님의 면접 일정을 다시 잡아야 합니다`;
  if (a.interview) return `${a.name} 님은 ${formatDay(a.interview.on)}에 면접을 봅니다`;
  switch (m.status) {
    case "바로 배치 가능": return `${a.name} 님은 ${a.dept ? `${deptName(w.departments, a.dept)} ` : ""}${hoursOf(w, a.dept, m.shifts)}에 바로 배치할 수 있습니다`;
    case "자리 조정 필요": return `${a.name} 님은 근무자가 옮기면 배치할 수 있습니다`;
    case "답을 기다리는 중": return wasAsked(w, a.id) ? `${a.name} 님의 답장을 기다리고 있습니다` : `${a.name} 님은 새 지원자입니다`;
    default: return `${a.name} 님에게 지금 맞는 자리가 없습니다`;
  }
}

export function PersonView({ id }: { id: string }) {
  const w = useWorkplace();
  const router = useRouter();
  const phone = usePhone();
  const [mode, setMode] = useState<Mode>();
  const a = w.applicants.find((x) => x.id === id);
  const back = { href: "/people", label: "지원자" };
  if (!a || a.erased) return <PageTitle back={back} title={a ? "정보를 지운 지원자입니다" : "지원자를 찾을 수 없습니다"}>{a ? "정한 날이 되어 이름과 연락처, 지원 내용을 모두 지웠습니다." : "처음 상태로 되돌렸거나 지운 지원자입니다."}</PageTitle>;

  const m = matchApplicant(a, w);
  const past = w.pastRecords.find((p) => p.id === a.pastId);
  const unclear = unclearItems(a);
  const met = a.interview?.attended;
  const open = !a.outcome && !a.request;
  const asked = wasAsked(w, a.id);
  const main = nextStep(a, w).action;
  const small = "min-h-11 px-4 text-label";
  const same = (x: Mode) => main && "mode" in main && main.mode === x;
  const offers = open && !met && !a.interview && !a.later && !same("면접");
  const canWait = Boolean(a.answers && (a.waiting || m.status === "맞는 자리 없음"));
  const wait = () => updateWorkplace(setWaiting(a.id, !a.waiting), { kind: "지원자", text: `${a.name} 님을 대기 명단${a.waiting ? "에서 뺌" : "에 둠"}` });
  const goes = (href: string) => main && "href" in main && main.href === href;
  /** 휴대폰에서는 버튼을 둘까지만 늘어놓고 나머지는 점 세 개 메뉴에 담는다. */
  const more = [
    ...(open && !met && !a.answers && !asked && !same("질문") ? [{ icon: MessageSquare, text: "질문 문자", run: () => setMode("질문") }] : []),
    ...(offers && !goes(`/reply/${a.id}`) ? [{ icon: PenLine, text: a.answers ? "조건 수정" : "조건 기록", run: () => router.push(`/reply/${a.id}`) }] : []),
    ...(a.interview && a.interview.attended !== false && !a.outcome && !goes(`/interview/${a.id}`) ? [{ icon: NotebookPen, text: a.review ? "메모 수정" : "면접 메모", run: () => router.push(`/interview/${a.id}`) }] : []),
    ...(met && a.review ? [{ icon: GitCompareArrows, text: "면접자와 비교", run: () => router.push(`/compare?ids=${a.id}`) }] : []),
    ...(open && canWait ? [{ icon: Hourglass, text: a.waiting ? "대기 해제" : "대기", run: wait }] : []),
    ...(open && !same("보류") ? [{ icon: Clock, text: "보류", run: () => setMode("보류") }] : []),
    ...(open ? [{ icon: X, text: "불합격", run: () => setMode("불합격") }] : []),
  ];
  return (
    <>
      <PageTitle back={back} title={titleOf(a, m, w)}>
        {open && met && `${formatDay(a.interview!.on)}에 면접을 봤고 ${daysSinceInterview(a, w.today)}일이 지났습니다. `}
        {open && !a.interview && !a.later && m.status === "맞는 자리 없음" && explainNoSeat(m, w)}
        {open && !a.interview && !a.later && m.status === "답을 기다리는 중" && (asked ? "근무 조건을 묻는 문자를 보냈고 아직 답장이 없습니다. 답장이 오면 붙여 넣어 적습니다." : "아직 연락하지 않았습니다. 다음에 할 일을 골라 주세요.")}
        {unclear.length > 0 && `통화로 ${unclear.join("과 ")}을 확인해 주세요.`}
        {a.outcome && !a.outcome.notifiedOn && met && "본인에게 아직 결과를 알리지 않았습니다."}
      </PageTitle>
      <div className={`-mt-3 flex gap-2 ${phone ? "*:not-last:flex-1 [&>*:only-child]:flex-1 *:px-3" : "flex-wrap sm:max-lg:gap-1.5 sm:max-lg:*:px-3.5 sm:max-lg:*:text-label sm:max-lg:*:whitespace-nowrap"}`}>
        {main && <ActButton action={main} onMode={setMode} tone="primary" />}
        {open && !met && <>
          {!a.interview && !a.later && !same("면접") && <Button tone="secondary" icon={CalendarClock} onClick={() => setMode("면접")}>면접 제안</Button>}
          {!phone && !a.answers && !asked && !same("질문") && <Button tone="secondary" icon={MessageSquare} onClick={() => setMode("질문")}>질문 문자</Button>}
          {!(phone && offers) && !goes(`/reply/${a.id}`) && <ButtonLink tone="secondary" icon={PenLine} href={`/reply/${a.id}`}>{a.answers ? "조건 수정" : "조건 기록"}</ButtonLink>}
        </>}
        {met && (a.review || a.request || a.outcome) && !goes(`/review/${a.id}`) && <ButtonLink tone="secondary" icon={ClipboardCheck} href={`/review/${a.id}`}>{a.outcome ? "결정 기록" : "결정"}</ButtonLink>}
        {!phone && a.interview && a.interview.attended !== false && !a.outcome && !goes(`/interview/${a.id}`) && <ButtonLink tone="secondary" icon={NotebookPen} href={`/interview/${a.id}`}>{a.review ? "메모 수정" : "면접 메모"}</ButtonLink>}
        {!phone && met && a.review && <ButtonLink tone="secondary" icon={GitCompareArrows} href={`/compare?ids=${a.id}`}>같은 자리 면접자와 비교</ButtonLink>}
        {open && !phone && canWait && (
          <Button tone="secondary" icon={Hourglass} onClick={wait}>
            {a.waiting ? "대기 해제" : "대기"}
          </Button>
        )}
        {open && !phone && !same("보류") && <Button tone="secondary" icon={Clock} onClick={() => setMode("보류")}>보류</Button>}
        {open && !phone && <Button tone="secondary" icon={X} onClick={() => setMode("불합격")}>불합격</Button>}
        {a.outcome && !["합격", "입사 포기"].includes(a.outcome.result) && <Button tone="secondary" icon={RotateCcw} onClick={() => updateWorkplace(reopen(a.id, stampNow()), { kind: "결정", text: `${a.name} 님을 다시 검토하기로 함` })}>다시 검토</Button>}
        {phone && more.length > 0 && <MoreMenu label="더 보기" icon={Ellipsis} items={more} />}
      </div>
      {mode && <ActDialog ids={[a.id]} mode={mode} onClose={() => setMode(undefined)} onDone={() => mode === "삭제" && router.push("/people")} />}
      <div className="grid grid-cols-1 items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <div className="flex flex-col gap-9">
          {open && a.interview && a.interview.attended === undefined && (
            <section className="flex flex-col gap-3 rounded-panel bg-fill px-6 py-5 max-sm:px-5">
              <h2 className="flex items-center gap-2 text-label text-sub"><CalendarClock aria-hidden className="size-[18px]" />면접 일정</h2>
              <div>
                <p className="text-section font-bold"><Tie>{formatDayFull(a.interview.on)} {formatClock(a.interview.at)}</Tie></p>
                <p className="text-label">{interviewState(a)}{a.interview.movedFrom && <span className="block text-sub">원래 일정: {formatDay(a.interview.movedFrom.slice(0, 10))} {formatClock(a.interview.movedFrom.slice(11))}</span>}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {a.interview.reply !== "보내기 전" && !same("답") && <Button tone="onFill" icon={PenLine} className={small} onClick={() => setMode("답")}>답 기록</Button>}
                <Button tone="onFill" icon={CalendarClock} className={small} onClick={() => setMode("면접")}>일정 변경</Button>
              </div>
            </section>
          )}
          {open && a.later && (
            <section className="flex flex-col gap-2 rounded-panel bg-fill px-6 py-5 max-sm:px-5">
              <h2 className="flex items-center gap-2 text-label text-sub"><CalendarClock aria-hidden className="size-[18px]" />일정 변경 요청</h2>
              <p className="text-section font-bold">{a.later.wish}</p>
              <p className="text-label">{formatDay(a.later.from)}에 다시 연락합니다.{a.later.before && <span className="block text-sub">원래 일정: {formatDay(a.later.before.slice(0, 10))} {formatClock(a.later.before.slice(11))}</span>}</p>
            </section>
          )}
          <section className="flex flex-col gap-2">
            <SectionTitle icon={ListChecks}>근무 조건</SectionTitle>
            {a.answers ? <Facts items={answerFacts(a, w)} /> : <p className="text-sub">아직 답이 없습니다.</p>}
          </section>
          {a.review && (
            <section className="flex flex-col gap-3">
              <SectionTitle icon={NotebookPen}>면접 메모</SectionTitle>
              <p className="rounded-item bg-fill px-5 py-4 text-label">{a.review.memo}</p>
              <dl>
                {REVIEW_ITEMS.map((k) => {
                  const { score, why } = a.review!.scores[k];
                  return (
                    <div key={k} className="grid grid-cols-[104px_44px_minmax(0,1fr)] gap-3 border-b border-line py-2.5 text-label max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-y-0.5 max-sm:*:last:col-span-2">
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
            <SectionTitle icon={FileText}>지원서</SectionTitle>
            <Facts
              items={[
                { label: "연락처", value: a.phone },
                { label: "지원 부서", value: open ? (
                  <select aria-label="지원 부서" value={a.dept ?? ""} onChange={(e) => updateWorkplace(setApplicantDept(a.id, e.target.value || undefined), { kind: "지원자", text: `${a.name} 님의 지원 부서를 ${withRo(deptName(w.departments, e.target.value || undefined))} 정함` })} className={inputLook}>
                    <option value="">부서 미정</option>
                    <DeptOptions of={w.departments} />
                  </select>
                ) : deptName(w.departments, a.dept) },
                { label: "적은 내용", value: a.note || "없음" },
                { label: "공고", value: w.postings.find((p) => p.id === a.postingId)?.name ?? "없음" },
                ...(a.keepConsent === undefined ? [] : [{ label: "정보 보관", value: a.keepConsent ? "6개월 동의" : "동의하지 않음" }]),
              ]}
            />
          </section>
          {past && (
            <section className="flex flex-col gap-1 rounded-panel bg-fill px-7 py-6 max-sm:p-5">
              <SectionTitle icon={History}>{past.appliedOn.slice(0, 4)}년 {Number(past.appliedOn.slice(5, 7))}월에도 지원했습니다</SectionTitle>
              <Facts items={[{ label: "결과", value: past.result }, { label: "이유", value: past.reason }]} />
              <p className="text-note text-sub">본인이 동의해 {formatDay(past.keepUntil)}까지 보관하는 기록입니다.</p>
            </section>
          )}
          {canRemove(a, w) && <button type="button" onClick={() => setMode("삭제")} className="press flex min-h-11 items-center gap-2 self-start text-label text-sub hover:text-ink order-last"><Trash2 aria-hidden className="size-[18px]" />잘못 올린 지원자라면 삭제</button>}
          {a.trail && a.trail.length > 0 && (
            <section>
              <SectionTitle icon={History} className="pb-2">지난 기록</SectionTitle>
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
          <span className="flex justify-between gap-3 text-note text-sub"><span className="whitespace-nowrap">{t.who}</span><span className="whitespace-nowrap">{formatStamp(t.at, today)}</span></span>
          {tie(t.text)}
        </li>
      ))}
    </ol>
  );
}
