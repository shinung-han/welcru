"use client";

import { CalendarClock, ClipboardPaste, FileSpreadsheet, FolderOpen, ImageUp, ListChecks, MessageSquare, Plus, ScanText, Sparkles, TriangleAlert, UserPlus, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActDialog } from "@/components/act-dialog";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { FileButton } from "@/components/file-button";
import { PageTitle } from "@/components/page-title";
import { inputLook } from "@/components/text-field";
import { EXAMPLE_CAPTURE, EXAMPLE_PASTE } from "@/data/example-import";
import { checkImport, digits, formatPhone, isPhoneComplete, parseApplicantRows, parsePastedApplicants, type ReadApplicant } from "@/domain/import-applicants";
import { formatDay } from "@/domain/dates";
import type { Mode } from "@/domain/next-step";
import type { Workplace } from "@/domain/types";
import { addApplicants } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";
import { readWithAi } from "./read-with-ai";
import { SectionTitle } from "@/components/section-title";
import { FormActions } from "@/components/form-actions";
import { DeptOptions } from "@/components/options";
import { readSheet } from "@/state/read-sheet";
import { Guide } from "@/components/guide";

const WAYS = ["캡처 올리기", "복사해서 붙여넣기", "엑셀 파일"] as const;
const SAME = ["같은 사람", "다른 사람"] as const;
type Item = ReadApplicant & { key: number; same?: (typeof SAME)[number]; skip?: boolean };

/** 한 줄의 상태. 같은 파일 안에서 번호가 겹치는 것도 이미 있는 지원자로 본다. */
function inspect(item: Item, i: number, items: Item[], w: Workplace) {
  const before = items.slice(0, i).filter((x) => !x.skip && isPhoneComplete(x.phone));
  const issue = checkImport(item, [...w.applicants, ...before], w.pastRecords);
  const settled = item.skip || !issue || issue.kind === "이미 있음" || (issue.kind === "지난 지원" && item.same !== undefined);
  return { item, issue, settled, adds: settled && !item.skip && issue?.kind !== "이미 있음" };
}

export function AddView() {
  const w = useWorkplace();
  const open = w.postings.filter((p) => !p.closedOn && !p.result);
  const [way, setWay] = useState<(typeof WAYS)[number]>("캡처 올리기");
  const [items, setItems] = useState<Item[]>([]);
  const [source, setSource] = useState("");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(open[0]?.id ?? "");
  const [dept, setDept] = useState("");
  const [added, setAdded] = useState<{ id: string; name: string }[] | null>(null);

  const show = (people: ReadApplicant[], from: string) => {
    setItems(withKeys(people));
    setSource(from);
    setError(people.length ? "" : "지원자를 찾지 못했습니다. 이름과 연락처가 함께 있는지 확인해 주세요.");
  };
  async function run(job: () => Promise<ReadApplicant[]>, from: string) {
    setBusy(true);
    setError("");
    setItems([]);
    try {
      show(await job(), from);
    } catch (e) {
      setError(e instanceof Error ? e.message : "읽지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  const readExcel = (file: Blob) => run(async () => {
    try {
      return parseApplicantRows(await readSheet(file));
    } catch {
      throw new Error("파일을 열지 못했습니다. 엑셀(.xlsx)로 저장한 파일인지 확인해 주세요.");
    }
  }, "엑셀");

  if (added) return <Added people={added} onMore={() => { setAdded(null); setItems([]); setSource(""); setPaste(""); }} />;
  if (open.length === 0) {
    return (
      <PageTitle back={{ href: "/people", label: "지원자" }} title="모집 중인 공고가 없습니다">
        <Link href="/postings" className="text-ink underline">공고</Link>를 열어야 지원자를 추가할 수 있습니다.
      </PageTitle>
    );
  }

  const rows = items.map((item, i) => inspect(item, i, items, w));
  const left = rows.filter((r) => !r.settled).length;
  const ready = rows.filter((r) => r.adds);
  const edit = (key: number, patch: Partial<Item>) => setItems(items.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const title = !items.length ? "지원자를 어떻게 가져올까요?"
    : left ? `${items.length}명 중 ${left}명만 확인하면 됩니다` : `${items.length}명을 모두 확인했습니다`;

  function save() {
    const people = ready.map(({ item, issue }) => ({
      postingId: posting,
      dept: dept || undefined,
      name: item.name,
      phone: formatPhone(item.phone),
      note: item.note,
      pastId: issue?.kind === "지난 지원" && item.same === "같은 사람" ? issue.past.id : undefined,
    }));
    const change = addApplicants(people);
    const fresh = change(w).applicants.slice(0, people.length);
    updateWorkplace(change, { kind: "지원자", text: `지원자 ${people.length}명을 추가함` });
    setAdded(fresh.map(({ id, name }) => ({ id, name })));
  }

  return (
    <>
      <PageTitle back={{ href: "/people", label: "지원자" }} title={title}>
        채용 사이트의 지원자 화면을 캡처하거나 복사해 넣으면 한 명씩 나눠 명단으로 만듭니다.
      </PageTitle>
      <div className="grid grid-cols-1 items-start gap-x-[72px] gap-y-10 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <SectionTitle icon={FolderOpen}>가져올 내용</SectionTitle>
          <ChoiceGroup label="넣는 방법" options={WAYS} value={[way]} onPick={(v) => { setWay(v); setError(""); }} />
          {way === "캡처 올리기" && (
            <>
              <div className={`relative overflow-hidden rounded-panel max-sm:max-h-[260px] ${busy ? "scan" : ""}`}>
                <Image src="/samples/applicants.png" alt="가상 지원자 여섯 명이 보이는 예시 캡처. 소이든 님의 연락처가 잘려 있습니다." width={760} height={780} loading="eager" className="h-auto w-full bg-fill" />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button icon={ImageUp} onClick={() => run(readExample, "예시")} disabled={busy}>{busy ? "나누는 중" : "명단 만들기"}</Button>
                <FileButton tone="secondary" label="내 캡처" accept="image/png,image/jpeg,image/webp" disabled={busy} onFile={(f) => run(() => readWithAi(f), "AI")} />
              </div>
              <Guide items={[
                { icon: TriangleAlert, text: "직접 고른 캡처는 AI가 읽도록 외부(Anthropic)로 전송됩니다. 실제 지원자의 정보는 넣지 마세요." },
                { icon: ScanText, text: "AI는 사진 속 글자를 이름, 연락처, 경력으로 나눠 적습니다. 잘린 번호는 지어내지 않고 사람에게 묻습니다." },
                { icon: ImageUp, text: "예시 캡처는 미리 준비한 결과를 보여 줍니다." },
              ]} />
            </>
          )}
          {way === "복사해서 붙여넣기" && (
            <>
              <textarea aria-label="복사한 지원자 글" rows={12} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="지원자 화면에서 복사한 글을 그대로 붙여 넣으세요." className="w-full rounded-panel border border-control p-6 text-label" />
              <div className="flex flex-wrap gap-2">
                <Button icon={ListChecks} disabled={busy || !paste.trim()} onClick={() => show(parsePastedApplicants(paste), "규칙")}>명단 만들기</Button>
                <Button tone="secondary" icon={ClipboardPaste} disabled={busy} onClick={() => setPaste(EXAMPLE_PASTE)}>예시 글</Button>
                {(source === "규칙" || error) && paste.trim() && (
                  <Button tone="secondary" icon={Sparkles} disabled={busy} onClick={() => run(() => readWithAi(paste), "AI")}>AI로 읽기</Button>
                )}
              </div>
              <p className="text-note text-sub">먼저 AI 없이 이름과 연락처를 찾습니다. 잘못 나뉘었을 때만 AI로 다시 읽으면 됩니다. 이때 글이 외부(Anthropic)로 전송됩니다.</p>
            </>
          )}
          {way === "엑셀 파일" && (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-panel border-[1.5px] border-dashed border-control p-7 max-sm:p-5 text-center">
              <p className="text-sub">칸 순서가 달라도 이름과 연락처를 찾아 맞춥니다.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <FileButton label="파일 선택" accept=".xlsx" disabled={busy} onFile={readExcel} />
                <Button tone="secondary" icon={FileSpreadsheet} disabled={busy} onClick={() => run(async () => {
                  const res = await fetch("/samples/applicants.xlsx");
                  if (!res.ok) throw new Error("예시 파일을 불러오지 못했습니다.");
                  return parseApplicantRows(await readSheet(await res.blob()));
                }, "엑셀")}>예시 파일</Button>
              </div>
            </div>
          )}
          <p role="status" className="text-label">
            {busy && "명단으로 나누고 있습니다."}
            {error && <span className="text-signal">{error}</span>}
          </p>
        </section>

        <section className="flex flex-col gap-5">
          <SectionTitle icon={Users}>정리한 명단</SectionTitle>
          {items.length === 0 ? <p className="text-sub"><span className="sm:hidden">위</span><span className="max-sm:hidden">왼쪽</span>에서 자료를 넣으면 여기에 나옵니다.</p> : (
            <>
              <ul className="rise flex flex-col gap-3">
                {rows.map((r) => <PersonRow key={r.item.key} {...r} onEdit={(p) => edit(r.item.key, p)} />)}
              </ul>
              <label className="flex flex-col gap-1.5 text-label text-sub">
                어느 부서에 지원했나요?
                <select value={dept} onChange={(e) => setDept(e.target.value)} className={inputLook}>
                  <option value="">아직 모름</option>
                  <DeptOptions of={w.departments} />
                </select>
                <span className="text-note">이 명단 전체에 넣습니다. 한 사람씩은 지원자 화면에서 바꿀 수 있습니다.</span>
              </label>
              {open.length > 1 && (
                <label className="flex flex-col gap-1.5 text-label text-sub">
                  어느 공고의 지원자인가요?
                  <select value={posting} onChange={(e) => setPosting(e.target.value)} className={inputLook}>
                    {open.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              )}
              {(left > 0 || !ready.length) && <p className="text-label text-sub">{left ? `${left}명을 먼저 확인하면 추가할 수 있습니다.` : "추가할 사람이 없습니다."}</p>}
              <FormActions>
                <Button icon={UserPlus} disabled={left > 0 || ready.length === 0} onClick={save}>
                  {ready.length ? `${ready.length}명 추가` : "추가"}
                </Button>
              </FormActions>
              <p className="text-note text-sub">사진, 나이, 성별은 가져오지 않습니다.</p>
            </>
          )}
        </section>
      </div>
    </>
  );
}

/** 예시는 AI를 부르지 않는다. 사진이 명단으로 바뀌는 순서가 보이도록 잠깐 기다렸다가 준비된 결과를 보여 준다. */
const readExample = () => new Promise<ReadApplicant[]>((done) => setTimeout(() => done(EXAMPLE_CAPTURE), 1300));
const withKeys = (people: ReadApplicant[]): Item[] => people.map((p, key) => ({ ...p, key }));

function PersonRow({ item, issue, settled, onEdit }: ReturnType<typeof inspect> & { onEdit: (patch: Partial<Item>) => void }) {
  // 번호를 고치는 동안 입력칸이 사라지지 않게, 처음에 잘려 있던 사람은 계속 열어 둔다.
  const [cut] = useState(!isPhoneComplete(item.phone));
  const note = item.skip ? "이번에는 추가하지 않습니다"
    : issue?.kind === "번호 확인" ? "번호가 잘려 있습니다"
    : issue?.kind === "이미 있음" ? "이미 있는 지원자라 건너뜁니다"
    : issue?.kind === "지난 지원"
      ? item.same === "같은 사람" ? "지난 기록을 연결합니다" : item.same ? "새 지원자로 추가합니다" : "전에 지원한 분인가요?"
      : cut ? "확인했습니다" : "";
  if (!cut && !issue) {
    return (
      <li className="grid min-h-[52px] grid-cols-[72px_136px_minmax(0,1fr)] items-center gap-3 border-b border-line max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-y-0 max-sm:py-2 max-sm:*:last:col-span-2 max-sm:*:last:text-label">
        <strong className="font-semibold">{item.name}</strong>
        <span>{item.phone}</span>
        <span className="text-sub">{item.note}</span>
      </li>
    );
  }
  return (
    <li className={`flex flex-col gap-2.5 rounded-panel border px-6 py-5 max-sm:px-5 ${settled ? "border-line" : "border-signal"}`}>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
        <strong className="font-semibold">{item.name}</strong>
        <span className={`font-medium ${settled ? "text-sub" : "text-signal"}`}>{note}</span>
      </div>
      {cut && !item.skip && (
        <div className="flex flex-wrap items-center gap-3 text-label text-sub">
          <label className="flex min-w-0 flex-1 items-center gap-3 whitespace-nowrap max-sm:basis-full">
            연락처
            <input
              type="tel"
              value={item.phone}
              onChange={(e) => onEdit({ phone: e.target.value })}
              onBlur={() => digits(item.phone).length === 11 && onEdit({ phone: formatPhone(item.phone) })}
              className={`${inputLook} w-full min-w-0 flex-1`}
            />
          </label>
          <button type="button" className="min-h-11 underline" onClick={() => onEdit({ skip: true })}>이 사람 빼기</button>
        </div>
      )}
      {item.skip && <button type="button" className="min-h-11 self-start text-label underline" onClick={() => onEdit({ skip: false })}>다시 넣기</button>}
      {issue?.kind === "지난 지원" && !item.skip && (
        <>
          <p className="text-label text-sub">
            {issue.past.appliedOn.slice(0, 4)}년 {formatDay(issue.past.appliedOn)}에{" "}
            {issue.samePhone ? "같은 이름과 연락처로 지원한 기록이 있습니다." : <>이름이 같은 분이 다른 <span className="max-xl:whitespace-nowrap">번호({issue.past.phone})로</span> 지원했습니다.</>}
          </p>
          <ChoiceGroup form label={`${item.name} 님이 같은 사람인지`} options={SAME} value={item.same ? [item.same] : []} onPick={(same) => onEdit({ same })} />
        </>
      )}
    </li>
  );
}

function Added({ people, onMore }: { people: { id: string; name: string }[]; onMore: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>();
  return (
    <>
      <PageTitle back={{ href: "/people", label: "지원자" }} title={`${people.length}명을 지원자에 추가했습니다`}>
        {people.map((p) => p.name).join(", ")} 님입니다. 다음에 할 일을 고르세요. 지원자 목록에서 한 명씩 정해도 됩니다.
      </PageTitle>
      <div className="flex flex-wrap gap-2">
        <Button icon={MessageSquare} onClick={() => setMode("질문")}>질문 문자</Button>
        <Button tone="secondary" icon={CalendarClock} onClick={() => setMode("면접")}>면접 제안</Button>
        <ButtonLink tone="secondary" icon={Users} href="/people?status=새+지원자">지원자 목록</ButtonLink>
        <Button tone="secondary" icon={Plus} onClick={onMore}>더 추가</Button>
      </div>
      <p className="text-label text-sub">지원서만으로 조건을 알기 어려우면 문자로 여섯 가지를 묻습니다. 바로 만나고 싶으면 면접 시간을 잡습니다.</p>
      {mode && <ActDialog ids={people.map((p) => p.id)} mode={mode} onClose={() => setMode(undefined)} onDone={() => router.push("/people")} />}
    </>
  );
}
