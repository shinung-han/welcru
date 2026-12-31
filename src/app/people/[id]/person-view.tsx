"use client";

import { Button, ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { formatDay } from "@/domain/dates";
import { matchApplicant, unclearItems } from "@/domain/matching";
import { explainNoSeat } from "@/domain/next-step";
import { shiftNames } from "@/domain/shift-name";
import { setWaiting } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

const Unclear = () => <span className="text-signal">직접 확인이 필요합니다</span>;

export function PersonView({ id }: { id: string }) {
  const w = useWorkplace();
  const a = w.applicants.find((x) => x.id === id);
  const back = { href: "/people", label: "지원자" };
  if (!a) return <PageTitle back={back} title="지원자를 찾을 수 없습니다">처음 상태로 되돌렸거나 지운 지원자입니다.</PageTitle>;

  const m = matchApplicant(a, w);
  const past = w.pastRecords.find((p) => p.id === a.pastId);
  const unclear = unclearItems(a);
  const answers = a.answers;
  const phonePage = `/phone/questions/${a.id}`;
  const title = {
    "바로 배치 가능": () => `${a.name} 님은 ${m.status === "바로 배치 가능" ? shiftNames(w.shifts, m.shifts) : ""}에 바로 배치할 수 있습니다`,
    "자리 조정 필요": () => `${a.name} 님은 근무자가 옮기면 배치할 수 있습니다`,
    "답을 기다리는 중": () => `${a.name} 님의 답을 기다리고 있습니다`,
    "맞는 자리 없음": () => `${a.name} 님에게 지금 맞는 자리가 없습니다`,
  }[m.status]();

  return (
    <>
      <PageTitle back={back} title={title}>
        {m.status === "맞는 자리 없음" && explainNoSeat(m, w)}
        {m.status === "답을 기다리는 중" && "질문 5가지를 보냈고 아직 답하지 않았습니다."}
        {unclear.length > 0 && `통화로 ${unclear.join("과 ")}을 확인해 주세요.`}
      </PageTitle>
      <div className="grid items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h2 className="text-section font-bold">본인이 알려준 조건</h2>
          {answers ? (
            <Facts
              items={[
                { label: "시간대", value: shiftNames(w.shifts, answers.shifts) },
                { label: "주말", value: answers.weekend ?? <Unclear /> },
                { label: "출근", value: answers.cannotReach.length ? `${shiftNames(w.shifts, answers.cannotReach)} 시작 시각은 어려움` : "고른 시간에 올 수 있음" },
                { label: "시작 가능일", value: answers.canStartOn ? (answers.canStartOn <= w.today ? "바로 가능" : formatDay(answers.canStartOn)) : <Unclear /> },
                { label: "경험", value: answers.experience },
              ]}
            />
          ) : <p className="text-sub">아직 답이 없습니다.</p>}
          <div className="flex flex-wrap gap-2 pt-2">
            <ButtonLink tone={answers ? "secondary" : "primary"} href={phonePage}>{answers ? "통화하며 답 고치기" : "지원자 휴대폰에서 답해 보기"}</ButtonLink>
            {m.status === "자리 조정 필요" && <ButtonLink href={`/match/${a.id}`}>자리 맞추기</ButtonLink>}
            {m.status === "맞는 자리 없음" && (
              <Button tone={a.waiting ? "secondary" : "primary"} onClick={() => updateWorkplace(setWaiting(a.id, !a.waiting))}>
                {a.waiting ? "대기 명단에서 빼기" : "대기 명단에 두기"}
              </Button>
            )}
          </div>
        </section>
        <div className="flex flex-col gap-8">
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
              <p className="text-note text-sub">본인이 정보 보관에 동의한 기록입니다.</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
