"use client";

import { useState } from "react";
import { PhoneButton, PhoneFacts, PhoneTitle } from "@/components/phone-frame";
import { buildQuestions, summarize, toAnswers, toDraft, toggleAnswer } from "@/domain/questions";
import { answerQuestions, setKeepConsent } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

export function QuestionsView({ id }: { id: string }) {
  const w = useWorkplace();
  const a = w.applicants.find((x) => x.id === id);
  const [draft, setDraft] = useState(() => toDraft(a?.answers ?? null, w));
  const [step, setStep] = useState(0);
  if (!a) return <PhoneTitle title="열 수 없는 링크입니다" help="지원 정보가 지워졌거나 주소가 잘못되었습니다." />;

  const questions = buildQuestions(w, draft);
  if (step >= questions.length) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        <PhoneTitle title="답을 잘 받았습니다" help="담당자가 확인한 뒤 문자로 연락드리겠습니다." />
        <PhoneFacts items={summarize(questions, draft)} />
        <div className="flex flex-col gap-2.5">
          <strong className="font-semibold">이번에 자리가 없으면 다시 연락드려도 될까요?</strong>
          <p className="text-label text-sub">
            동의하면 이름, 연락처, 면접 기록을 6개월 동안 보관합니다. 답은 결과에 영향을 주지 않습니다.
          </p>
          <div role="group" aria-label="보관 동의" className="grid grid-cols-2 gap-2">
            {[true, false].map((yes) => (
              <button
                key={String(yes)}
                type="button"
                aria-pressed={a.keepConsent === yes}
                onClick={() => updateWorkplace(setKeepConsent(a.id, yes))}
                className={`h-12 rounded-item font-semibold ${a.keepConsent === yes ? "bg-ink text-white" : "bg-fill"}`}
              >
                {yes ? "네, 괜찮아요" : "아니요"}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-auto"><PhoneButton kind="light" onClick={() => setStep(0)}>답 고치기</PhoneButton></div>
      </div>
    );
  }

  const q = questions[step];
  const last = step === questions.length - 1;
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex min-h-11 items-center justify-between text-label text-sub">
        {step > 0
          ? <button type="button" className="min-h-11 pr-3 font-medium text-ink" onClick={() => setStep(step - 1)}>이전</button>
          : <span>{w.name}</span>}
        <span>{step + 1} / {questions.length}</span>
      </div>
      <div aria-hidden className="-mt-4 h-1 rounded-pill bg-fill"><div className="h-1 origin-left rounded-pill bg-ink transition-transform duration-500" style={{ transform: `scaleX(${(step + 1) / questions.length})` }} /></div>
      <div key={q.key} aria-live="polite" className="slide-in"><PhoneTitle title={q.title} help={q.help} /></div>
      <div key={`${q.key}-options`} role="group" aria-label={q.title} className="rise flex flex-col gap-2.5">
        {q.options.map((o) => {
          const on = draft[q.key].includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => setDraft(toggleAnswer(draft, q, o.value))}
              className={`press flex min-h-[66px] items-center justify-between gap-3 rounded-item px-5 text-left text-[17px] font-semibold ${on ? "bg-ink text-white" : "bg-fill"}`}
            >
              <span>{o.label}</span>
              {o.sub && <span className="text-label font-normal">{o.sub}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-auto pt-2">
        <PhoneButton
          disabled={draft[q.key].length === 0}
          onClick={() => {
            if (last) updateWorkplace(answerQuestions(a.id, toAnswers(draft, w)), { kind: "지원자", text: `${a.name} 님이 질문에 답함`, who: "본인이 휴대폰에서 답함", final: true });
            setStep(step + 1);
          }}
        >
          {last ? "보내기" : "다음"}
        </PhoneButton>
      </div>
    </div>
  );
}
