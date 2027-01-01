"use client";

import { DeptLabel } from "@/components/dept-icon";
import { withGa } from "@/domain/josa";
import { CELLS, ColumnHead } from "@/components/column-head";
import { Building2, ChevronRight, Clock, Copy, Download, Ellipsis, FilePenLine, Filter, Gavel, Pencil, Printer, Save, ScanSearch, TrendingUpDown, X } from "lucide-react";
import Link from "next/link";
import { ReportTabs } from "./report-tabs";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/button";
import { MoreMenu } from "@/components/more-menu";
import { Roll } from "@/components/roll";
import { tie } from "@/components/tie";
import { PageTitle } from "@/components/page-title";
import { SectionTitle } from "@/components/section-title";
import { inputLook } from "@/components/text-field";
import { changed } from "@/domain/changed";
import { formatStamp } from "@/domain/dates";
import { conclusionOf, draftReport, factsOf, weekLabel } from "@/domain/report";
import { tasksOf } from "@/domain/today";
import type { Report, ReportFacts } from "@/domain/types";
import { saveReport } from "@/state/actions";
import { downloadSheet } from "@/state/download";
import { notify } from "@/state/notice";
import { stampNow, updateWorkplace, roleName, useDemo } from "@/state/store";

const people = (names: string[]) => names.join(", ") || "없음";

/** 부소장이 한 주를 정리해 저장하고 소장이 읽는 보고서. 지난 보고는 저장한 때의 숫자 그대로 보여 준다. */
export function ReportView() {
  const demo = useDemo();
  const { workplace: w, role } = demo;
  const [deputy, director] = [roleName(demo, "부소장"), roleName(demo, "소장")];
  const [week, setWeek] = useState("");
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const draft = draftReport(w);
  const saved = w.reports.find((r) => r.id === draft.id);
  const live = factsOf(w);
  const before = w.reports.filter((r) => r.from < draft.from).toSorted((a, b) => b.from.localeCompare(a.from));
  const past = before.find((r) => r.id === week);
  const boss = role === "소장";
  // 소장은 저장된 보고를 본다. 부소장은 지금 기록으로 만든 초안을 고친다.
  const report: Omit<Report, "savedAt"> = past ?? { ...draft, ...(saved ? { text: saved.text } : {}), facts: (boss && saved?.facts) || live };
  const { facts } = report;
  const shown = text ?? report.text;
  const label = weekLabel(report);
  const dirty = !saved || changed(saved.text, shown) || changed(saved.facts, live);
  const requests = past ? [] : tasksOf(w, "소장");

  const state = past ? `${formatStamp(past.savedAt, w.today)}에 저장한 보고입니다.${facts ? " 그때 숫자 그대로입니다." : ""}`
    : !saved ? (boss ? `${withGa(deputy)} 아직 저장하지 않은 초안입니다.` : `기록으로 만든 초안입니다. 저장하면 ${director} 계정에서도 이 내용이 보입니다.`)
      : `${formatStamp(saved.savedAt, w.today)}에 저장했습니다.${!boss && dirty ? " 그 뒤에 바뀐 내용이 있어 다시 저장할 수 있습니다." : ""}`;

  function save() {
    updateWorkplace(saveReport({ ...draft, text: shown.trim(), savedAt: stampNow().at, facts: live }), { kind: "입사", text: `${label} 주간 보고를 저장함` });
    setText(null);
  }
  async function copy() {
    const part = (title: string, list: string[]) => (list.length ? `\n\n${title}\n${list.map((x) => `- ${x}`).join("\n")}` : "");
    const body = facts ? `\n${conclusionOf(facts)}${part("빈자리가 바뀐 까닭", facts.causes)}${part("살펴볼 점", facts.points.map((p) => p.text))}${part("부서별", facts.depts.map((d) => `${d.name}: 정원 ${d.need}, 정해진 사람 ${d.filled}, 빈자리 ${d.gap}`))}` : "";
    try {
      await navigator.clipboard.writeText(`${label} 주간 보고${body}\n\n이번 주에 한 일\n${shown}`);
      setFailed(false);
      notify("주간 보고를 복사했습니다");
    } catch {
      setFailed(true);
    }
  }
  const download = () => facts && downloadSheet(`주간보고-${report.from}`, ["시간대", "정원", "지금", "시작 예정", "남는 빈자리"], [
    ...facts.rows.map((r) => [r.name, r.need, r.now, people(r.coming), r.gap]), ...facts.depts.map((d) => [`${d.name} 부서`, d.need, "", "", d.gap]),
  ]);

  return (
    <>
      <div className="hidden text-label text-sub print:block">{w.name} 주간 보고, {label}</div>
      <PageTitle title={facts ? conclusionOf(facts) : `${label} 보고입니다`}
        actions={<div className="flex items-center gap-1 print:hidden">
          <Button tone="secondary" icon={Printer} onClick={() => print()}>인쇄와 PDF</Button>
          <MoreMenu label="더 보기" icon={Ellipsis} items={[{ icon: Copy, text: "글로 복사", run: copy }, ...(facts ? [{ icon: Download, text: "엑셀로 내려받기", run: download }] : [])]} />
        </div>}>
        <span className="print:hidden">{state}</span>
      </PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <ReportTabs />
        <select aria-label="보고서 고르기" value={past?.id ?? ""} onChange={(e) => { setWeek(e.target.value); setText(null); }} className={`${inputLook} max-sm:w-full`}>
          <option value="">이번 주, {weekLabel(draft)}</option>
          {before.map((r) => <option key={r.id} value={r.id}>{weekLabel(r)}</option>)}
        </select>
        {failed && <span role="alert" className="text-label text-signal">복사하지 못했습니다. 글을 직접 골라 복사해 주세요.</span>}
      </div>

      {facts ? <Summary facts={facts} past={Boolean(past)} /> : <p className="text-sub">글만 저장하던 때의 보고라 그때 숫자는 남아 있지 않습니다.</p>}

      {!past && (
        <section className="flex flex-col gap-3 rounded-panel bg-ink p-7 max-sm:p-5 text-white print:border print:border-line print:bg-white print:text-ink">
          <SectionTitle icon={Gavel}>{requests.length ? `${withGa(director)} 정할 일 ${requests.length}건` : `지금 ${director}의 승인을 기다리는 일은 없습니다`}</SectionTitle>
          {requests.length ? (
            <ul>
              {requests.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/20 py-3 print:border-line">
                  <span className="min-w-0 flex-[1_1_260px]"><strong className="font-semibold">{t.name} 님 합격, {t.tag}</strong><span className="block text-label text-on-ink-sub print:text-sub">{t.text}</span></span>
                  <ButtonLink tone="inverse" href={t.href} className="min-h-11 px-4 text-label print:hidden">{boss ? "결정" : "의견 보기"}</ButtonLink>
                </li>
              ))}
            </ul>
          ) : <p className="text-label text-on-ink-sub print:text-sub">{withGa(deputy)} 합격 의견을 올리면 여기에 모입니다.</p>}
        </section>
      )}
      {past && facts && facts.requests > 0 && <p className="text-sub">저장할 때 {director}의 승인을 기다리던 일은 {facts.requests}건이었습니다.</p>}

      <section className="flex flex-col gap-3">
        <SectionTitle icon={FilePenLine}>한 일과 다음에 할 일</SectionTitle>
        {text === null
          ? <p className="rounded-item bg-fill px-6 py-5 whitespace-pre-line print:border print:border-line print:bg-white">{tie(shown)}</p>
          : <textarea aria-label="보고 문장" value={text} rows={10} maxLength={3000} onChange={(e) => setText(e.target.value)} className="rounded-input border border-control p-5" />}
        {!past && !boss && (
          <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
            {text === null ? <Button tone="secondary" icon={Pencil} onClick={() => setText(shown)}>수정</Button> : <Button tone="secondary" icon={X} onClick={() => setText(null)}>취소</Button>}
            <Button icon={Save} disabled={!shown.trim() || !dirty} onClick={save}>저장</Button>
          </div>
        )}
      </section>

      {facts && <Details facts={facts} />}
      <p className="text-note text-sub">모든 수는 이 체험판의 가상 기록에서 셌습니다.</p>
    </>
  );
}

/** 빈자리가 바뀐 까닭과 살펴볼 점 */
function Summary({ facts, past }: { facts: ReportFacts; past: boolean }) {
  return (
    <div className="grid gap-x-12 gap-y-9 lg:grid-cols-2 print:gap-y-5">
      <section>
        <SectionTitle icon={TrendingUpDown} className="pb-2">{facts.last ? `${facts.last.label} ${facts.last.gap}명에서 ${facts.gap}명` : "빈자리가 바뀐 까닭"}</SectionTitle>
        <Lines>
          {facts.causes.map((c) => { const at = c.indexOf(":"); return <li key={c} className="flex gap-4 border-t border-line py-3"><strong className="w-20 shrink-0 font-semibold">{c.slice(0, at)}</strong><span className="min-w-0">{tie(c.slice(at + 2))}</span></li>; })}
          {!facts.causes.length && <li className="border-t border-line py-3 text-sub">{facts.last ? "그 뒤로 퇴사, 입사, 이동, 정원이 새로 정해진 기록이 없습니다." : "견줄 지난 보고가 없습니다. 이번 주를 저장하면 다음 보고부터 바뀐 까닭이 나옵니다."}</li>}
        </Lines>
      </section>
      <section>
        <SectionTitle icon={ScanSearch} className="pb-2">살펴볼 점</SectionTitle>
        <Lines>
          {facts.points.map((p) => (
            <li key={p.text} className="border-t border-line">
              {past ? <span className="block py-3">{p.text}</span> : (
                <Link href={p.href} className="group flex items-center gap-3 py-3 hover:bg-hover"><span className="min-w-0 flex-1">{tie(p.text)}</span><ChevronRight aria-hidden className="size-4 shrink-0 text-control transition-transform group-hover:translate-x-0.5 print:hidden" /></Link>
              )}
            </li>
          ))}
          {!facts.points.length && <li className="border-t border-line py-3 text-sub">기록에서 눈에 띄는 점이 없습니다.</li>}
        </Lines>
      </section>
    </div>
  );
}
const Lines = ({ children }: { children: ReactNode }) => <ul className="border-b border-line">{children}</ul>;

/** 결론을 뒷받침하는 숫자 */
function Details({ facts }: { facts: ReportFacts }) {
  const { departments } = useDemo().workplace;
  const max = Math.max(1, facts.funnel[0]?.count ?? 0);
  return (
    <>
      <section className="break-inside-avoid">
        <SectionTitle icon={Filter} className="pb-3">지원부터 합격까지</SectionTitle>
        {facts.funnel[0]?.count ? (
          <ul className="grid gap-x-6 gap-y-5 max-sm:gap-y-3 sm:grid-cols-5 print:grid-cols-5">
            {facts.funnel.map((f) => (
              <li key={f.label} className="flex flex-col gap-1 max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:items-baseline max-sm:*:nth-[n+3]:col-span-2">
                <span className="text-label text-sub">{f.label}</span>
                <span className="text-title font-bold max-sm:text-section"><Roll value={f.count} />명</span>
                <span aria-hidden className="h-1.5 w-full overflow-hidden rounded-pill bg-line"><span className="block h-full rounded-pill bg-ink" style={{ width: `${(f.count / max) * 100}%` }} /></span>
                <span className="pt-1 text-note text-sub">{f.from}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sub">이때는 진행 중인 공고의 지원자가 없었습니다.</p>}
      </section>
      <Table icon={Building2} title="부서별 인원" head={["부서", "정원", "정해진 사람", "남는 빈자리"]}
        rows={facts.depts.map((d) => ({ id: d.id, name: <DeptLabel d={{ name: d.name, icon: departments.find((x) => x.id === d.id)?.icon }} className="gap-1.5" />, cells: [d.need, d.filled], gap: d.gap ? `${d.gap}명 (${d.where})` : "" }))} />
      <Table icon={Clock} title="시간대별 인원" head={["시간대", "정원", "지금", "시작 예정", "남는 빈자리"]}
        rows={facts.rows.map((r) => ({ id: r.id, name: r.name, cells: [r.need, r.now, people(r.coming)], gap: r.gap ? `${r.gap}명` : "" }))} />
    </>
  );
}

function Table({ icon, title, head, rows }: { icon: typeof Clock; title: string; head: string[]; rows: { id: string; name: ReactNode; cells: (string | number)[]; gap: string }[] }) {
  return (
    <section className="break-inside-avoid">
      <SectionTitle icon={icon} className="pb-3">{title}</SectionTitle>
      <div role="region" aria-label={`${title} 표`} tabIndex={0} className="relative overflow-x-auto overscroll-x-contain">
        <table className={`w-full sm:min-w-[520px] max-sm:text-label ${CELLS.all}`}>
          <thead><tr className="border-b border-line text-note text-sub">{head.map((h) => <th key={h} scope="col" className="pb-2.5 font-normal"><ColumnHead>{h}</ColumnHead></th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="h-12 border-b border-line print:h-9">
                <th scope="row" className="font-semibold">{r.name}</th>
                {r.cells.map((c, i) => <td key={i}>{c}</td>)}
                <td className={r.gap ? "font-semibold text-signal" : ""}>{r.gap || "없음"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
