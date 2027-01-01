"use client";

import { Building2, Clock, Copy, FilePenLine, FileSpreadsheet, Pencil, Save, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { Roll } from "@/components/roll";
import { formatStamp } from "@/domain/dates";
import { draftReport, funnelOf, deptRows, reportRows } from "@/domain/report";
import { saveReport } from "@/state/actions";
import { downloadSheet } from "@/state/download";
import { notify } from "@/state/notice";
import { stampNow, updateWorkplace, useWorkplace } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { changed } from "@/domain/changed";
import { Slide } from "@/components/slide";

export function ReportView() {
  const w = useWorkplace();
  const draft = draftReport(w);
  const saved = w.reports.find((r) => r.id === draft.id);
  const funnel = funnelOf(w);
  const rows = reportRows(w);
  const depts = deptRows(w);
  const [pick, setPick] = useState(3);
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = text ?? saved?.text ?? draft.text;
  const max = Math.max(1, funnel[0].count);
  const people = (names: string[]) => names.join(", ") || "없음";

  async function copy() {
    const table = rows.map((r) => `${r.name}: 정원 ${r.need}, 지금 ${r.now}, 시작 예정 ${people(r.coming)}, 빈자리 ${r.gap}`).join("\n");
    try {
      await navigator.clipboard.writeText(`${draft.label} 주간 보고\n${draft.title}\n\n${funnel.map((f) => `${f.label} ${f.count}명`).join(", ")}\n\n${table}\n\n${depts.map((d) => `${d.name}: 정원 ${d.need}, 정해진 사람 ${d.filled}, 빈자리 ${d.gap}`).join("\n")}\n\n${shown}`);
      setFailed(false);
      notify("주간 보고를 복사했습니다");
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <PageTitle title={draft.title}>{draft.label}, 기록으로 만든 초안입니다. {saved && `${formatStamp(saved.savedAt, w.today)}에 저장했습니다.`}</PageTitle>
      <section>
        <div role="group" aria-label="지원부터 합격까지" className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {funnel.map((f, i) => (
            <button key={f.label} type="button" aria-pressed={pick === i} onClick={() => setPick(i)} className={`press relative isolate flex flex-col gap-1 rounded-item px-4 py-3.5 text-left ${pick === i ? "" : "hover:bg-hover"}`}>
              {pick === i && <Slide id="funnel" className="-z-10 rounded-item bg-fill" />}
              <span className="text-label text-sub">{f.label}</span>
              <span className="text-page font-bold"><Roll value={f.count} delay={i * 0.12} /><span className="text-title">명</span></span>
              <span aria-hidden className="mt-1 h-1.5 w-full overflow-hidden rounded-pill bg-line"><span className="grow-x block h-full rounded-pill bg-ink" style={{ width: `${(f.count / max) * 100}%`, animationDelay: `${0.2 + i * 0.12}s` }} /></span>
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={pick} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} aria-live="polite" className="px-4 pt-2.5 text-label text-sub">{funnel[pick].from}</motion.p>
        </AnimatePresence>
      </section>
      <section>
        <SectionTitle icon={Clock} className="pb-3">시간대별 인원</SectionTitle>
        <div role="region" aria-label="시간대별 인원 표" tabIndex={0} className="relative overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[560px]">
            <thead><tr className="border-b border-line text-left text-note text-sub">{["시간대", "정원", "지금", "시작 예정", "남는 빈자리"].map((h) => <th key={h} scope="col" className="pb-2.5 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="h-[54px] border-b border-line">
                  <th scope="row" className="text-left text-section font-bold">{r.name}</th><td>{r.need}</td><td>{r.now}</td><td>{people(r.coming)}</td>
                  <td className={r.gap ? "font-semibold text-signal" : ""}>{r.gap ? `${r.gap}명` : "없음"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <SectionTitle icon={Building2} className="pb-3">부서별 인원</SectionTitle>
        <div role="region" aria-label="부서별 인원 표" tabIndex={0} className="relative overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[520px]">
            <thead><tr className="border-b border-line text-left text-note text-sub">{["부서", "정원", "정해진 사람", "남는 빈자리"].map((h) => <th key={h} scope="col" className="pb-2.5 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {depts.map((d) => (
                <tr key={d.id} className="h-[54px] border-b border-line">
                  <th scope="row" className="text-left font-semibold">{d.name}</th><td>{d.need}</td><td>{d.filled}</td>
                  <td className={d.gap ? "font-semibold text-signal" : ""}>{d.gap ? `${d.gap}명 (${d.where})` : "없음"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle icon={FilePenLine}>이번 주에 바뀐 것</SectionTitle>
        {text === null
          ? <p className="rounded-item bg-fill px-6 py-5 whitespace-pre-line">{shown}</p>
          : <textarea aria-label="보고 문장" value={text} rows={10} maxLength={3000} onChange={(e) => setText(e.target.value)} className="rounded-input border border-control p-5" />}
      </section>
      <div className="flex flex-wrap items-center gap-2">
        {text !== null && <Button tone="secondary" icon={X} onClick={() => setText(null)}>취소</Button>}
        <Button icon={Save} disabled={!shown.trim() || (Boolean(saved) && !changed(saved!.text, shown))} onClick={() => { updateWorkplace(saveReport({ id: draft.id, from: draft.from, to: draft.to, text: shown.trim(), savedAt: stampNow().at }), { kind: "입사", text: `${draft.label} 주간 보고를 저장함` }); setText(null); }}>저장</Button>
        {text === null && <Button tone="secondary" icon={Pencil} onClick={() => setText(shown)}>수정</Button>}
        {text === null && <Button tone="secondary" icon={Copy} onClick={copy}>복사</Button>}
        <Button tone="secondary" icon={FileSpreadsheet} onClick={() => downloadSheet(`주간보고-${draft.from}`, ["시간대", "정원", "지금", "시작 예정", "남는 빈자리"], [...rows.map((r) => [r.name, r.need, r.now, people(r.coming), r.gap]), ...depts.map((d) => [`${d.name} 부서`, d.need, "", "", d.gap])])}>엑셀</Button>
        {failed && <span role="alert" className="px-2 text-label text-signal">복사하지 못했습니다. 글을 직접 골라 복사해 주세요.</span>}
      </div>
      <p className="text-note text-sub">모든 수는 이 체험판의 가상 기록에서 셌습니다.</p>
    </>
  );
}
