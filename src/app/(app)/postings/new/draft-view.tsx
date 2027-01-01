"use client";

import { CircleHelp, Copy, LayoutGrid, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { PageTitle } from "@/components/page-title";
import { Facts } from "@/components/rows";
import { TextField } from "@/components/text-field";
import { shortPlace } from "@/domain/messages";
import { findBias, writePosting, type WeekendRule } from "@/domain/posting-draft";
import { openPlaces } from "@/domain/seats";
import { addPosting } from "@/state/actions";
import { notify } from "@/state/notice";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";

const WEEKENDS: WeekendRule[] = ["매주", "격주", "협의"];
const QUESTIONS = [
  { label: "시간대", value: "일할 수 있는 시간대를 모두 고르기" },
  { label: "주말", value: "토요일과 일요일 근무" },
  { label: "출근", value: "고른 시간에 맞춰 올 수 있는지" },
  { label: "시작일", value: "일할 수 있는 날짜" },
  { label: "경험", value: "비슷한 일을 해 본 적" },
];

export function DraftView() {
  const w = useWorkplace();
  const [open] = useState(() => openPlaces(w).map((p) => ({ ...p, key: `${p.dept.id} ${p.shift.id}` })));
  const full = w.departments.filter((d) => !open.some((o) => o.dept.id === d.id)).map((d) => d.name);
  const [picked, setPicked] = useState(() => open.map((s) => s.key));
  const [weekend, setWeekend] = useState<WeekendRule>("격주");
  const [pay, setPay] = useState("");
  /** 직접 고친 글. null이면 왼쪽에서 고른 대로 만든다. */
  const [custom, setCustom] = useState<string | null>(null);
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const [listed, setListed] = useState(false);

  const seats = open.filter((s) => picked.includes(s.key)).map((s) => ({ id: s.dept.id, dept: s.dept.name, shift: s.shift, count: s.gap }));
  const total = seats.reduce((n, s) => n + s.count, 0);
  const text = custom ?? writePosting({ place: shortPlace(w.name), seats, weekend, pay });
  const bias = findBias(text);
  const change = (fn: () => void) => { fn(); setCopy("idle"); setListed(false); };
  const labels = new Map(open.map((s) => [`${s.dept.name} ${s.shift.name} ${s.gap}명`, s.key]));

  if (open.length === 0) {
    return (
      <PageTitle back={{ href: "/postings", label: "공고" }} title="지금은 모집할 빈자리가 없습니다">
        <Link href="/settings" className="text-ink underline">정원</Link>을 바꾸거나 <Link href="/staff" className="text-ink underline">직원</Link>의 퇴사 예정을 적으면 다시 계산합니다.
      </PageTitle>
    );
  }
  return (
    <>
      <PageTitle back={{ href: "/postings", label: "공고" }} title={total ? `${total}명을 모집하는 공고 초안입니다` : "모집할 자리를 골라 주세요"}>
        읽어 보고 고친 뒤 복사해서 채용 사이트에 붙여 넣으면 됩니다.
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3">
            <SectionTitle icon={LayoutGrid}>이번에 모집할 부서와 시간대</SectionTitle>
            <ChoiceGroup form
              many
              label="모집할 부서와 시간대"
              options={[...labels.keys()]}
              value={[...labels].filter(([, id]) => picked.includes(id)).map(([l]) => l)}
              onPick={(l) => change(() => {
                const id = labels.get(l)!;
                setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
              })}
            />
            {full.length > 0 && <p className="text-label text-sub">{full.join(", ")}: 빈자리가 없어 빠져 있습니다.</p>}
          </section>
          <section className="flex flex-col gap-3">
            <SectionTitle icon={SlidersHorizontal}>직접 정할 것</SectionTitle>
            <TextField label="급여" value={pay} placeholder="비워 두면 초안에 표시됩니다" onChange={(e) => change(() => setPay(e.target.value))} />
            <span className="text-label text-sub">주말 근무</span>
            <ChoiceGroup form label="주말 근무" options={WEEKENDS} value={[weekend]} onPick={(v) => change(() => setWeekend(v))} />
            {custom !== null && (
              <p className="text-label">
                직접 고친 글에는 <span className="sm:hidden">위</span><span className="max-sm:hidden">왼쪽</span>에서 바꾼 내용이 들어가지 않습니다.{" "}
                <button type="button" className="min-h-11 underline" onClick={() => change(() => setCustom(null))}>고른 대로 다시 만들기</button>
              </p>
            )}
          </section>
          <section className="flex flex-col gap-1">
            <SectionTitle icon={CircleHelp}>지원자에게 이어서 물어볼 것</SectionTitle>
            <Facts items={QUESTIONS} />
          </section>
        </div>
        <section className="flex flex-col gap-4">
          {custom === null ? (
            <p className="rounded-panel bg-fill p-7 max-sm:p-5 whitespace-pre-line sm:first-line:text-figure sm:first-line:font-bold"><strong className="max-sm:block max-sm:text-figure sm:[font-weight:inherit]">{text.split("\n")[0]}</strong><span className="max-sm:hidden">{"\n"}</span>{text.slice(text.split("\n")[0].length + 1)}</p>
          ) : (
            <textarea
              aria-label="공고 글"
              value={custom}
              rows={18}
              onChange={(e) => change(() => setCustom(e.target.value))}
              className="w-full rounded-panel border border-control p-7 max-sm:p-5"
            />
          )}
          <div role="status">
            {bias.length > 0 && (
              <div className="rounded-panel border border-signal px-6 py-5 max-sm:px-5">
                <strong className="font-semibold">나이, 성별, 외모를 조건으로 적은 문장이 있습니다</strong>
                <ul className="text-label text-signal">{bias.map((b, i) => <li key={i}>&ldquo;{b}&rdquo;</li>)}</ul>
                <p className="text-label text-sub">채용에서 차별이 될 수 있어 빼거나 하는 일로 바꿔 적어 주세요.</p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              icon={Copy}
              disabled={total === 0 || bias.length > 0}
              onClick={() => navigator.clipboard.writeText(text).then(() => { setCopy("done"); notify("공고를 복사했습니다"); }, () => setCopy("failed"))}
            >
              복사
            </Button>
            {custom === null && <Button tone="secondary" icon={Pencil} onClick={() => setCustom(text)}>수정</Button>}
          </div>
          {copy === "failed" && <p role="alert" className="text-label text-signal">복사하지 못했습니다. 글을 직접 선택해 복사해 주세요.</p>}
          {copy === "done" && (
            <div className="flex flex-wrap items-center gap-3 rounded-panel bg-fill px-6 py-5 max-sm:px-5">
              {listed ? (
                <p>공고 목록에 추가했습니다. <Link href="/postings" className="underline">공고 보기</Link></p>
              ) : (
                <>
                  <p className="flex-1">채용 사이트에 올렸다면 목록에 추가해 지원자를 따로 모을 수 있습니다.</p>
                  <Button
                    tone="onFill"
                    icon={Plus}
                    onClick={() => {
                      updateWorkplace(addPosting(seats.map((s) => ({ dept: s.id, shift: s.shift.id, count: s.count }))), { kind: "지원자", text: "새 공고를 목록에 올림" });
                      setListed(true);
                    }}
                  >
                    목록에 추가
                  </Button>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
