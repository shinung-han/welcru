"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MemoField } from "@/components/memo-field";
import { PhoneButton, PhoneTitle } from "@/components/phone-frame";
import { ScorePicker } from "@/components/score-picker";
import { inputLook } from "@/components/text-field";
import { formatDay } from "@/domain/dates";
import { emptyReview } from "@/domain/interview";
import { findUnfair } from "@/domain/memo";
import { REVIEW_ITEMS, type Applicant } from "@/domain/types";
import { saveReview } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";

export function ManagerMemo({ id }: { id: string }) {
  const a = useWorkplace().applicants.find((x) => x.id === id);
  if (!a?.interview || a.erased) return <PhoneTitle title="면접 기록을 찾을 수 없습니다" help="주소가 잘못되었거나 지운 기록입니다." />;
  return <Form key={a.id} a={a} />;
}

function Form({ a }: { a: Applicant }) {
  const router = useRouter();
  const first = a.review ?? emptyReview("", "");
  const [memo, setMemo] = useState(first.memo);
  const [scores, setScores] = useState(first.scores);
  const unfair = [memo, ...REVIEW_ITEMS.map((k) => scores[k].why)].some((t) => findUnfair(t).length);
  const noReason = REVIEW_ITEMS.some((k) => scores[k].score !== null && !scores[k].why.trim());
  return (
    <div className="flex flex-1 flex-col gap-6">
      <Link href="/phone/today" className="-my-2 flex min-h-11 items-center gap-0.5 self-start text-label text-sub"><ChevronLeft aria-hidden className="-ml-1 size-[18px]" />오늘 할 일</Link>
      <PhoneTitle title={`${a.name} 님의 면접`} help={`${formatDay(a.interview!.on)}에 만났고 아직 결정하지 않았습니다.`} />
      <MemoField label="메모" value={memo} onChange={setMemo} rows={6} />
      {REVIEW_ITEMS.map((k) => (
        <div key={k} className="flex flex-col gap-2">
          <h2 className="font-semibold">{k} <span className="font-normal text-sub">{scores[k].score ? `${scores[k].score}점` : "아직 적지 않음"}</span></h2>
          <ScorePicker label={k} value={scores[k].score} onPick={(score) => setScores({ ...scores, [k]: { ...scores[k], score } })} />
          {scores[k].score !== null && <input aria-label={`${k} 점수의 이유`} placeholder="이유를 적어 주세요" value={scores[k].why} maxLength={200} onChange={(e) => setScores({ ...scores, [k]: { ...scores[k], why: e.target.value } })} className={`${inputLook} text-label`} />}
        </div>
      ))}
      <p role="status" className="text-label text-signal">{unfair ? "나이나 외모처럼 일과 관계없는 문장을 빼 주세요." : noReason ? "점수를 준 항목에는 이유를 적어 주세요." : ""}</p>
      <PhoneButton disabled={!memo.trim() || unfair || noReason} onClick={() => { updateWorkplace(saveReview(a.id, { memo: memo.trim(), scores }, stampNow()), { kind: "결정", text: `${a.name} 님의 면접 메모를 저장함` }); router.push(`/review/${a.id}`); }}>저장하고 결정하기</PhoneButton>
    </div>
  );
}
