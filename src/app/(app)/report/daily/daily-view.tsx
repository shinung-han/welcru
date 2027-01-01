"use client";

import { Copy, Download, Ellipsis, Plus, RefreshCw, Save, Sparkles, TableProperties, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ColumnHead } from "@/components/column-head";
import { DateInput } from "@/components/date-input";
import { FormActions } from "@/components/form-actions";
import { LeaveGuard } from "@/components/leave-guard";
import { MemoField } from "@/components/memo-field";
import { MoreMenu } from "@/components/more-menu";
import { PageTitle } from "@/components/page-title";
import { SectionTitle } from "@/components/section-title";
import { inputLook } from "@/components/text-field";
import { changed } from "@/domain/changed";
import { formatDay, formatStamp } from "@/domain/dates";
import { withGa } from "@/domain/josa";
import type { IsoDate, WorkLog, WorkRow } from "@/domain/types";
import { addMemoRows, newWorkLog, nextRowId, sortRows, withFacts, WORK_SECTIONS, workFacts, workSheetText } from "@/domain/worklog";
import { saveWorkLog } from "@/state/actions";
import { downloadSheet } from "@/state/download";
import { notify } from "@/state/notice";
import { roleName, stampNow, updateWorkplace, useDemo } from "@/state/store";
import { ReportTabs } from "../report-tabs";
import { writeWithAi } from "./write-with-ai";

type Draft = Omit<WorkLog, "savedAt">;
const COLUMNS = "sm:grid-cols-[148px_minmax(0,1fr)_44px]";

/** 하루의 기록을 모은 업무일지 초안. 메모를 더하고 고친 뒤 복사해 회사의 엑셀 양식에 붙여 넣는다. */
export function DailyView() {
  const demo = useDemo();
  const { workplace: w, role } = demo;
  const readOnly = role === "소장";
  const [on, setOn] = useState<IsoDate>(w.today);
  /** 날짜별로 고치는 중인 초안. 날짜를 바꿔 보아도 사라지지 않는다. */
  const [drafts, setDrafts] = useState<Record<IsoDate, Draft>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);

  const startOf = (day: IsoDate): Draft => w.worklogs.find((x) => x.on === day) ?? newWorkLog(w, day);
  const saved = w.worklogs.find((x) => x.on === on);
  const d = drafts[on] ?? startOf(on);
  const isEdited = (x: Draft) => { const s = startOf(x.on); return changed([s.rows, s.removed, s.memo], [x.rows, x.removed, x.memo]); };
  const unsaved = Object.values(drafts).filter(isEdited);
  const edited = unsaved.some((x) => x.on === on);
  const edit = (change: (now: Draft) => Draft, day = on) => setDrafts((all) => ({ ...all, [day]: change(all[day] ?? startOf(day)) }));
  const editRow = (id: string, patch: Partial<WorkRow>) => edit((x) => ({ ...x, rows: sortRows(x.rows.map((r) => (r.id === id ? { ...r, ...patch } : r))) }));

  const facts = workFacts(w, on);
  const fresh = withFacts(d.rows, d.removed, facts);
  const stale = changed(fresh, d.rows);
  const gone = d.removed.filter((id) => facts.some((f) => f.id === id));
  const rows = d.rows.filter((r) => r.text.trim());

  function save(list: Draft[]) {
    for (const x of list) updateWorkplace(saveWorkLog({ ...x, rows: x.rows.filter((r) => r.text.trim()), savedAt: stampNow().at }), { kind: "입사", text: `${formatDay(x.on)} 업무일지를 저장함` });
    setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([day]) => !list.some((x) => x.on === day))));
  }
  async function write() {
    const memo = d.memo.trim();
    setBusy(true);
    const { rows: more, by, usedUp } = await writeWithAi(memo, [...w.staff, ...w.applicants, ...w.hires].map((p) => p.name));
    // 정리하는 동안 더 적은 메모는 남긴다.
    edit((x) => ({ ...x, memo: x.memo.replace(memo, "").trim(), rows: addMemoRows(x.rows, more) }), on);
    setNote(by === "AI" ? `AI가 메모를 ${more.length}줄로 정리해 아래 초안에 넣었습니다. 메모와 견주어 확인해 주세요.` : `${usedUp || "AI를 쓰지 못했습니다."} 메모의 글을 그대로 ${more.length}줄로 나눠 넣었습니다. 아래에서 고칠 수 있습니다.`);
    setBusy(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(workSheetText(d.rows));
      setFailed(false);
      notify("복사했습니다. 엑셀에서 넣을 첫 칸을 누르고 붙여 넣으세요");
    } catch {
      setFailed(true);
    }
  }
  const download = () => downloadSheet(`업무일지-${on}`, ["날짜", "구분", "내용"], sortRows(rows).map((r) => [on, r.section, r.text]));
  const state = saved ? `${formatStamp(saved.savedAt, w.today)}에 저장했습니다.` : readOnly ? `${withGa(roleName(demo, "부소장"))} 아직 저장하지 않은 초안입니다.` : "그날 Welcru에 남은 기록을 모았습니다. 여기에 없는 일만 메모로 더하면 됩니다.";

  return (
    <>
      <PageTitle title={saved && !edited ? `${formatDay(on)} 업무일지입니다` : `${formatDay(on)} 업무일지 초안입니다`}>
        {state}
      </PageTitle>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ReportTabs />
        <label className="flex items-center gap-2.5 text-label text-sub">날짜
          <DateInput value={on} max={w.today} onDate={(day) => { if (day && day <= w.today) { setOn(day); setNote(""); } }} className={inputLook} />
        </label>
      </div>

      {!readOnly && (
        <section className="flex flex-col gap-3 rounded-panel bg-fill p-5 sm:p-7">
          <MemoField label="기록에 없는 일" value={d.memo} rows={3} placeholder="예: 오후에 이송 지연 민원 1건, 사과드리고 한 명 더 보냄. 휠체어 2대 수리 맡김" onChange={(memo) => edit((x) => ({ ...x, memo }))} />
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="min-w-0 flex-[1_1_300px] text-note text-sub">누르면 이 메모만 AI(Claude)로 보냅니다. 환자나 실제 사람의 이름은 적지 마세요.</p>
            <Button tone="onFill" icon={Sparkles} disabled={busy || !d.memo.trim()} onClick={write}>{busy ? "정리하는 중" : "AI로 정리"}</Button>
          </div>
          <p role="status" className="text-label font-medium empty:hidden">{note}</p>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <SectionTitle icon={TableProperties}>업무일지 내용</SectionTitle>
          <span className="flex flex-wrap gap-1">
            {!readOnly && gone.length > 0 && <Button tone="secondary" className="min-h-11 px-4 text-label" onClick={() => edit((x) => ({ ...x, removed: [], rows: withFacts(x.rows, [], facts) }))}>지운 기록 {gone.length}줄 되살리기</Button>}
            {!readOnly && stale && <Button tone="secondary" icon={RefreshCw} className="min-h-11 px-4 text-label" onClick={() => edit((x) => ({ ...x, rows: fresh }))}>바뀐 기록 반영</Button>}
            <MoreMenu label="더 보기" icon={Ellipsis} items={[{ icon: Download, text: "엑셀로 내려받기", run: download }]} />
          </span>
        </div>
        <div>
          <div className={`hidden gap-x-3 border-b border-line pb-2.5 text-note text-sub sm:grid ${COLUMNS}`}><ColumnHead>구분</ColumnHead><ColumnHead>내용</ColumnHead><span /></div>
          <ul>
            <AnimatePresence initial={false}>
              {d.rows.map((r) => (
                <motion.li key={`${on} ${r.id}`} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 30 }} className={`grid grid-cols-[minmax(0,1fr)_44px] items-start gap-x-3 gap-y-2 border-b border-line py-2.5 ${COLUMNS}`}>
                  {readOnly ? <><strong className="font-semibold sm:text-center">{r.section}</strong><span className="col-span-2 sm:col-span-1">{r.text}</span></> : (
                    <>
                      <select aria-label="구분" value={r.section} onChange={(e) => editRow(r.id, { section: e.target.value })} className={`${inputLook} w-full`}>
                        {[...new Set([...WORK_SECTIONS, r.section])].map((s) => <option key={s}>{s}</option>)}
                      </select>
                      <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                        <textarea aria-label={`${r.section} 내용`} value={r.text} rows={1} maxLength={500} onChange={(e) => editRow(r.id, { text: e.target.value })} className={`${inputLook} block h-auto! field-sizing-content min-h-12 w-full resize-none py-2.5`} />
                        {r.from && r.from.replace(/\.$/, "") !== r.text && <p className="px-1 pt-1 text-note text-sub">메모: {r.from}</p>}
                      </div>
                      <button type="button" aria-label={`${r.text || "빈 줄"} 지우기`} title="지우기" onClick={() => edit((x) => ({ ...x, rows: x.rows.filter((y) => y.id !== r.id), removed: r.base === undefined ? x.removed : [...x.removed, r.id] }))} className="press col-start-2 row-start-1 flex size-11 items-center justify-center self-center rounded-pill hover:bg-fill sm:col-start-auto sm:row-start-auto sm:self-start"><X aria-hidden className="size-[18px]" /></button>
                    </>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {!d.rows.length && <p className="border-b border-line py-6 text-center text-sub">{formatDay(on)}에 남은 기록이 없습니다.</p>}
        </div>
        {!readOnly && <div><Button tone="secondary" icon={Plus} onClick={() => edit((x) => ({ ...x, rows: sortRows([...x.rows, { id: nextRowId(x.rows), section: "업무 내용", text: "" }]) }))}>줄 추가</Button></div>}
        {failed && <p role="alert" className="text-label text-signal">복사하지 못했습니다. 점 세 개 메뉴의 엑셀로 내려받기를 써 주세요.</p>}
        <FormActions>
          {!readOnly && <Button tone="secondary" icon={Save} disabled={(!edited && Boolean(saved)) || !rows.length} onClick={() => save([d])}>저장</Button>}
          <Button icon={Copy} disabled={!rows.length} onClick={copy}>엑셀용으로 복사</Button>
        </FormActions>
      </section>
      {unsaved.length > 0 && <LeaveGuard title="저장하지 않은 업무일지가 있습니다" problem={null} onSave={() => save(unsaved)} />}
    </>
  );
}
