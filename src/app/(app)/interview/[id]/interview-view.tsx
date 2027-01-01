"use client";

import { deptName, hoursOf } from "@/domain/department";
import { ArrowRight, CalendarClock, Check, CircleCheck, CircleHelp, ClipboardPaste, Save, Sparkles, Star, Trash2, UserX } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { MemoField } from "@/components/memo-field";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { answerFacts } from "@/components/answer-facts";
import { ScorePicker } from "@/components/score-picker";
import { inputLook } from "@/components/text-field";
import { formatClock, formatDay, formatDayFull } from "@/domain/dates";
import { emptyReview, questionsToAsk } from "@/domain/interview";
import { findUnfair, removeSentence, type Sentence } from "@/domain/memo";
import { REVIEW_ITEMS, type Applicant, type ReviewItem, type Workplace } from "@/domain/types";
import { saveReview, setAttended } from "@/state/actions";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { sortWithAi } from "./sort-with-ai";
import { SectionTitle } from "@/components/section-title";
import { changed } from "@/domain/changed";
import { FormActions } from "@/components/form-actions";

const SAMPLE = "비슷한 시설 일을 1년 했고 손님 안내도 해 봤다고 함. 길을 헷갈려 하는 손님을 직접 데려다줬다고 함. D 근무는 계속 가능. 젊어서 빨리 배울 것 같음.";

export function InterviewView({ id, sample }: { id: string; sample?: boolean }) {
  const w = useWorkplace();
  const a = w.applicants.find((x) => x.id === id);
  if (!a?.interview || a.erased) {
    return (
      <>
        <PageTitle back={{ href: "/calendar", label: "캘린더" }} title={a && !a.erased ? `${a.name} 님은 면접 시간이 아직 없습니다` : "지원자를 찾을 수 없습니다"} />
        {a && !a.erased && <div><ButtonLink icon={CalendarClock} href={`/people/${a.id}`}>면접 시간 정하기</ButtonLink></div>}
      </>
    );
  }
  return <Form key={a.id} a={a} w={w} sample={sample} />;
}

function Form({ a, w, sample }: { a: Applicant; w: Workplace; sample?: boolean }) {
  const router = useRouter();
  const i = a.interview!;
  const first = a.review ?? emptyReview("", w.today);
  const [memo, setMemo] = useState(first.memo || (sample ? SAMPLE : ""));
  const [scores, setScores] = useState(first.scores);
  const [sorted, setSorted] = useState<Sentence[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [asked, setAsked] = useState<number[]>([]);
  const unfair = findUnfair(memo);
  const edit = (k: ReviewItem, patch: Partial<(typeof scores)[ReviewItem]>) => setScores((s) => ({ ...s, [k]: { ...s[k], ...patch } }));

  /** 나눈 문장을 점수의 이유로 넣는다. 직접 고친 이유는 그 항목에 새 문장이 있을 때만 바뀐다. */
  function apply(list: Sentence[]) {
    setSorted(list);
    setScores((s) => Object.fromEntries(REVIEW_ITEMS.map((k) => {
      const why = list.filter((x) => x.item === k).map((x) => x.text).join(" ");
      return [k, why ? { ...s[k], why } : s[k]];
    })) as typeof scores);
  }
  async function sort() {
    setBusy(true);
    const { list, by, usedUp } = await sortWithAi(memo);
    apply(list);
    setNote(by === "AI" ? "AI가 메모의 문장을 항목별로 나눴습니다." : `${usedUp} 정해 둔 낱말로 문장을 나눴습니다. 항목이 맞지 않으면 아래에서 직접 고쳐 주세요.`.trim());
    setBusy(false);
  }
  const changeMemo = (v: string) => { setMemo(v); setSorted(null); };
  const loose = sorted?.filter((x) => x.item === null) ?? [];
  const early = i.on > w.today;

  function save() {
    updateWorkplace(saveReview(a.id, { memo: memo.trim(), scores }, stampNow()), { kind: "결정", text: `${a.name} 님의 면접 메모를 저장함` });
    router.push(`/review/${a.id}`);
  }
  return (
    <>
      <PageTitle
        back={{ href: "/calendar", label: "캘린더" }}
        title={i.attended ? `${a.name} 님과 ${formatDay(i.on)}에 만났습니다` : `${a.name} 님과 ${formatClock(i.at)}에 만납니다`}
        actions={i.attended === undefined && (
          <Button tone="secondary" icon={UserX} onClick={() => { updateWorkplace(setAttended(a.id, false, stampNow()), { kind: "결정", text: `${a.name} 님이 면접에 오지 않음` }); router.push("/calendar"); }}>불참</Button>
        )}
      >
        {`${deptName(w.departments, a.dept)}${a.answers ? ` ${hoursOf(w, a.dept, a.answers.shifts)}` : ""} 지원자입니다. `}{!i.attended && `${formatDayFull(i.on)} 면접입니다. `}{early && "체험에서는 면접 날 전에도 미리 적어 볼 수 있습니다."}
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-9">
          <section>
            <SectionTitle icon={CircleHelp} className="pb-2">이것만 더 물어보세요</SectionTitle>
            <ul>
              {questionsToAsk(a, w).map((x, n) => {
                const on = asked.includes(n);
                return (
                  <li key={x.q}>
                    <button type="button" aria-pressed={on} onClick={() => setAsked(on ? asked.filter((y) => y !== n) : [...asked, n])} className="grid w-full grid-cols-[26px_minmax(0,1fr)] gap-x-3 border-b border-line py-3.5 text-left">
                      <span className={`mt-0.5 flex size-[22px] items-center justify-center rounded-pill border-[1.5px] transition-colors ${on ? "border-ink bg-ink text-white" : "border-control"}`}>{on && <Check aria-hidden className="size-3.5" strokeWidth={3} />}</span>
                      <span><span className={`transition-colors ${on ? "text-sub" : "font-medium"}`}>{x.q}</span><span className="block text-note text-sub">{x.why}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <section>
            <SectionTitle icon={CircleCheck} className="pb-1">이미 확인한 것</SectionTitle>
            <Facts items={answerFacts(a, w)} />
          </section>
        </div>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <MemoField label="면접 메모" value={memo} onChange={changeMemo} placeholder="들은 말과 본 행동을 문장으로 적어 주세요" />
            <div className="flex flex-wrap gap-2">
              <Button tone="secondary" icon={Sparkles} disabled={!memo.trim() || busy} onClick={sort}>{busy ? "나누는 중" : "항목 나누기"}</Button>
              {!memo && <Button tone="secondary" icon={ClipboardPaste} onClick={() => changeMemo(SAMPLE)}>예시 메모</Button>}
            </div>
            <p role="status" className="text-note text-sub">{note && sorted && note}</p>
          </div>
          <AnimatePresence>
            {unfair.length > 0 && (
              <motion.section initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} className="flex flex-col items-start gap-3 rounded-panel border border-signal px-6 py-5 max-sm:px-5">
                <div>
                  <h3 className="font-semibold">일과 관계없는 내용은 평가 이유로 저장하지 않습니다</h3>
                  <p className="text-label text-sub">{unfair.map((s) => `"${s}"`).join(", ")}을 빼거나, 직접 보고 들은 답으로 바꿔 주세요.</p>
                </div>
                <Button tone="secondary" icon={Trash2} onClick={() => changeMemo(unfair.reduce(removeSentence, memo))}>문장 삭제</Button>
              </motion.section>
            )}
          </AnimatePresence>
          {loose.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="font-semibold">어느 항목인지 골라 주세요</h3>
              {loose.map((x) => (
                <label key={x.text} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2">
                  <span className="min-w-0 flex-1">{x.text}</span>
                  <select value="" onChange={(e) => apply(sorted!.map((y) => (y === x ? { ...y, item: e.target.value as ReviewItem } : y)))} className={inputLook}>
                    <option value="">항목 고르기</option>
                    {REVIEW_ITEMS.map((k) => <option key={k}>{k}</option>)}
                  </select>
                </label>
              ))}
            </section>
          )}
          <section>
            <SectionTitle icon={Star} className="pb-1">항목별 점수와 이유</SectionTitle>
            <p className="pb-2 text-label text-sub">1점은 부족함, 5점은 아주 좋음입니다. 묻지 못한 항목은 비워 두세요.</p>
            {REVIEW_ITEMS.map((k) => (
              <div key={k} className="flex flex-col gap-2.5 border-b border-line py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 max-sm:gap-x-1">
                  <h3 className="font-semibold max-sm:text-label">{k}</h3>
                  <ScorePicker label={k} value={scores[k].score} onPick={(score) => edit(k, { score })} />
                </div>
                <input aria-label={`${k} 점수의 이유`} value={scores[k].why} maxLength={200} placeholder="메모에 없습니다. 들은 말을 적어 주세요" onChange={(e) => edit(k, { why: e.target.value })} className={`${inputLook} w-full text-label ${findUnfair(scores[k].why).length ? "border-signal" : ""}`} />
              </div>
            ))}
          </section>
          <SaveBar memo={memo} scores={scores} onSave={save} next={a.review && !changed([a.review.memo, a.review.scores], [memo, scores]) ? `/review/${a.id}` : undefined} />
          <p className="text-note text-sub">AI는 메모에 있는 문장을 항목으로 옮기기만 합니다. 점수는 면접관이 직접 누릅니다. AI는 합격을 권하지 않습니다.</p>
        </div>
      </div>
    </>
  );
}

/** 점수를 준 항목에는 이유가 있어야 나중에 비교할 수 있다. */
/** next는 저장한 뒤로 고친 것이 없을 때 이어서 갈 결정 화면 */
function SaveBar({ memo, scores, onSave, next }: { memo: string; scores: Record<ReviewItem, { score: number | null; why: string }>; onSave: () => void; next?: string }) {
  const noReason = REVIEW_ITEMS.filter((k) => scores[k].score !== null && !scores[k].why.trim());
  const bad = findUnfair(memo).length > 0 || REVIEW_ITEMS.some((k) => findUnfair(scores[k].why).length);
  const problem = !memo.trim() ? "메모를 적어 주세요." : bad ? "일과 관계없는 문장을 먼저 빼 주세요." : noReason.length ? `${noReason.join(", ")} 점수의 이유를 적어 주세요.` : "";
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="text-label text-sub empty:hidden">{problem}</p>
      <FormActions>{next ? <ButtonLink icon={ArrowRight} href={next}>결정</ButtonLink> : <Button icon={Save} disabled={Boolean(problem)} onClick={onSave}>저장</Button>}</FormActions>
    </div>
  );
}
