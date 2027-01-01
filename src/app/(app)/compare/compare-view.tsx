"use client";

import { deptPicture } from "@/components/dept-icon";
import { Clock, Ellipsis, Info, PenLine, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ActDialog } from "@/components/act-dialog";
import { ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Guide } from "@/components/guide";
import { MoreMenu } from "@/components/more-menu";
import { usePhone } from "@/state/use-phone";
import { PageTitle } from "@/components/page-title";
import { candidatesFor, COMPARE_SORTS, comparePlaces, firstPlace, type CompareSort } from "@/domain/compare";
import { formatDay } from "@/domain/dates";
import { deptName, placeName } from "@/domain/department";
import { missingItems, totalScore } from "@/domain/interview";
import type { Mode } from "@/domain/next-step";
import { shiftName, shiftNames } from "@/domain/shift-name";
import { REVIEW_ITEMS, type Applicant } from "@/domain/types";
import { useWorkplace } from "@/state/store";

/** 한 번에 나란히 놓는 사람 수. 더 많으면 글이 좁아져 읽기 어렵다. */
const MOST = 4;
const MOST_ON_PHONE = 2;

/** 한 자리를 정해 두고, 그 자리에서 일할 수 있는 면접자를 세로로 나란히 견준다. */
export function CompareView({ dept, shift, ids }: { dept?: string; shift?: string; ids?: string[] }) {
  const w = useWorkplace();
  const phone = usePhone();
  const most = phone ? MOST_ON_PHONE : MOST;
  const [at, setAt] = useState(() => firstPlace(w, { dept, shift, ids }));
  const [sort, setSort] = useState<CompareSort>("면접 본 순서");
  const [chosen, setChosen] = useState<string[] | null>(() => (!ids || !at ? null : ids.length > 1 ? ids : [...ids, ...candidatesFor(w, at).map((a) => a.id).filter((x) => x !== ids[0])].slice(0, MOST)));
  const [acting, setActing] = useState<{ id: string; mode: Mode } | null>(null);
  const back = { href: "/people", label: "지원자" };
  const places = comparePlaces(w);
  // 마지막 사람의 결과를 정해 자리가 비면 견줄 사람이 있는 다른 자리를 연다.
  const place = places.find((p) => p.dept === at?.dept && p.shift === at.shift) ?? firstPlace(w);
  if (!place) return <PageTitle back={back} title="아직 비교할 면접자가 없습니다">면접 메모와 점수를 적으면 같은 자리에서 일할 수 있는 사람끼리 비교할 수 있습니다.</PageTitle>;

  const all = candidatesFor(w, place, sort);
  const kept = chosen && all.filter((a) => chosen.includes(a.id));
  const people = kept?.length ? kept.slice(0, most) : candidatesFor(w, place).slice(0, most).sort((a, b) => all.indexOf(a) - all.indexOf(b));
  const shown = people.map((a) => a.id);
  const name = placeName(w, place.dept, place.shift);
  const go = (p: typeof place) => { setAt(p); setChosen(null); };
  const depts = w.departments.filter((d) => places.some((p) => p.dept === d.id));
  const here = places.filter((p) => p.dept === place.dept);
  const label = (p: typeof place) => `${shiftName(w.shifts, p.shift)} ${p.count}`;
  return (
    <>
      <PageTitle back={back} title={place.gap ? `${name} 빈자리 ${place.gap}명을 두고 ${people.length}명을 비교합니다` : `${name}에서 일할 수 있는 ${people.length}명을 비교합니다`}>
        {place.gap ? "" : "지금은 이 자리에 빈자리가 없습니다. "}같은 자리에서 일할 수 있다고 답했고 면접을 본 사람끼리 봅니다. 결정은 이름 아래에서 합니다.
      </PageTitle>
      <div className="grid gap-x-10 gap-y-4 max-sm:grid-cols-[minmax(0,1fr)] lg:grid-cols-[auto_auto_1fr]">
        <Pick text="부서"><ChoiceGroup label="부서" picture={(n) => deptPicture(depts.find((d) => d.name === n)!)} options={depts.map((d) => d.name)} value={[deptName(w.departments, place.dept)]} onPick={(n) => { const list = places.filter((p) => p.dept === depts.find((d) => d.name === n)!.id); go(list.find((p) => p.shift === place.shift) ?? list[0]); }} /></Pick>
        <Pick text="시간대와 면접자 수"><ChoiceGroup label="시간대" options={here.map(label)} value={[label(place)]} onPick={(l) => go(here.find((p) => label(p) === l)!)} /></Pick>
        <Pick text="순서"><ChoiceGroup label="순서" options={COMPARE_SORTS} value={[sort]} onPick={setSort} /></Pick>
      </div>
      {all.length > 2 && (
        <Pick text={`비교할 사람 (${most}명까지)`}>
          <ChoiceGroup many label="비교할 사람" options={all.map((a) => a.name)} value={people.map((a) => a.name)} onPick={(n) => {
            const { id } = all.find((a) => a.name === n)!;
            if (!shown.includes(id)) setChosen([...shown, id].slice(-most));
            else if (shown.length > 1) setChosen(shown.filter((x) => x !== id));
          }} />
        </Pick>
      )}
      <div role="region" aria-label="면접자 비교표" tabIndex={0} className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full table-fixed text-left align-top" style={phone ? undefined : { minWidth: 84 + people.length * 150 }}>
          <colgroup>{!phone && <col className="w-[84px] lg:w-36" />}{people.map((a) => <col key={a.id} />)}</colgroup>
          <thead>
            <tr className="align-top">
              {!phone && <td className="sticky left-0 z-10 bg-white" />}
              {people.map((a) => <th key={a.id} scope="col" className="px-2 pb-5 font-normal max-sm:first:pl-0 max-sm:last:pr-0 sm:px-4"><Person a={a} onAct={(mode) => setActing({ id: a.id, mode })} /></th>)}
            </tr>
          </thead>
          <tbody>
            <Row name="주말" people={people} of={(a) => a.answers!.weekend ?? <Unknown />} />
            <Row name="시작" people={people} of={(a) => (a.answers!.canStartOn ? (a.answers!.canStartOn <= w.today ? "바로 가능" : `${formatDay(a.answers!.canStartOn)}부터`) : <Unknown />)} />
            <Row name="가능한 시간대" people={people} of={(a) => shiftNames(w.shifts, a.answers!.shifts)} />
            <Row name="경험" people={people} of={(a) => a.answers!.experience ?? <span className="text-sub">답하지 않음</span>} />
            {REVIEW_ITEMS.map((k) => <Row key={k} name={k} people={people} of={(a) => <Score {...a.review!.scores[k]} />} />)}
            <Row name="합계" people={people} of={(a) => {
              const miss = missingItems(a.review).length;
              return <><strong className="text-title font-bold">{totalScore(a.review!)}</strong><span className="text-sub"> / {(REVIEW_ITEMS.length - miss) * 5}점</span>{miss > 0 && <span className="block text-label text-signal">{miss}개를 묻지 않아 바로 견주기 어렵습니다.</span>}</>;
            }} />
          </tbody>
        </table>
      </div>
      <Guide items={[
        { icon: PenLine, text: "점수와 이유는 면접관이 직접 적은 것입니다. AI는 점수를 매기거나 누구를 뽑으라고 권하지 않습니다." },
        { icon: Users, text: "합계가 높다고 저절로 합격하지 않습니다. 이유와 근무 조건을 함께 보고 사람이 결정합니다." },
        ...(w.applicants.some((a) => shown.includes(a.id) && !a.dept) ? [{ icon: Info, text: "지원 부서를 정하지 않은 사람은 어느 부서에서든 함께 나옵니다." }] : []),
      ]} />
      {acting && <ActDialog ids={[acting.id]} mode={acting.mode} onClose={() => setActing(null)} />}
    </>
  );
}

const Pick = ({ text, children }: { text: string; children: ReactNode }) => <div className="flex flex-col gap-1"><span className="text-note text-sub">{text}</span>{children}</div>;
const Unknown = () => <span className="font-semibold text-signal">확인 필요</span>;

function Person({ a, onAct }: { a: Applicant; onAct: (mode: Mode) => void }) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Link href={`/people/${a.id}`} className="text-title font-bold hover:underline">{a.name}</Link>
        <span className="block text-label text-sub">{[a.dept ? "" : "부서 미정", a.interview && `${formatDay(a.interview.on)} 면접`, a.outcome?.result ?? (a.request ? "승인 기다림" : "")].filter(Boolean).join(", ")}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <ButtonLink href={`/review/${a.id}`} className="min-h-11 max-w-60 flex-1 px-4 text-label">{a.request ? "의견 보기" : "결정"}</ButtonLink>
        <MoreMenu label={`${a.name} 님 더 보기`} icon={Ellipsis} items={[
          { icon: UserRound, text: "자세히 보기", run: () => router.push(`/people/${a.id}`) },
          ...(!a.outcome && !a.request ? [{ icon: Clock, text: "보류", apart: true, run: () => onAct("보류") }, { icon: X, text: "불합격", run: () => onAct("불합격") }] : []),
        ]} />
      </div>
    </div>
  );
}

function Row({ name, people, of }: { name: string; people: Applicant[]; of: (a: Applicant) => ReactNode }) {
  // 휴대폰에서는 항목 이름을 윗줄로 올려 두 사람의 글이 화면을 반씩 쓴다.
  if (usePhone()) {
    return (
      <>
        <tr className="border-t border-line"><th scope="colgroup" colSpan={people.length} className="pt-3.5 text-note font-normal text-sub">{name}</th></tr>
        <tr className="align-top">{people.map((a) => <td key={a.id} className="px-2 pt-0.5 pb-3.5 first:pl-0 last:pr-0">{of(a)}</td>)}</tr>
      </>
    );
  }
  return (
    <tr className="border-t border-line align-top">
      <th scope="row" className="sticky left-0 z-10 bg-white py-4 pr-3 text-label font-semibold">{name}</th>
      {people.map((a) => <td key={a.id} className="px-2 py-4 sm:px-4">{of(a)}</td>)}
    </tr>
  );
}

/** 다섯 칸 중 몇 칸인지로 점수를 보이고, 그렇게 준 이유를 바로 아래에 둔다. */
function Score({ score, why }: { score: number | null; why: string }) {
  if (!score) return <span className="text-label font-semibold text-signal">안 물음</span>;
  return (
    <>
      <span className="flex items-center gap-2.5">
        <strong className="font-semibold whitespace-nowrap">{score}점</strong>
        <span aria-hidden className="flex max-w-28 flex-1 gap-0.5">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-pill ${n <= score ? "bg-ink" : "bg-line"}`} />)}</span>
      </span>
      <span className="mt-1 block text-label text-sub">{why || "이유를 적지 않았습니다."}</span>
    </>
  );
}
