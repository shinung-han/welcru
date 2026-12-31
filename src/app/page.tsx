import { Button } from "@/components/button";
import { DataTable } from "@/components/data-table";
import { Section } from "@/components/section";
import { TextField } from "@/components/text-field";
import { saesol } from "@/data/saesol";
import { matchApplicant, type Match } from "@/domain/matching";
import { countSeats, totalGap } from "@/domain/seats";
import { PlanPreview } from "./plan-preview";

const COLORS = [
  { name: "글자, 주요 버튼", token: "ink", swatch: "bg-ink" },
  { name: "보조 글자", token: "sub", swatch: "bg-sub" },
  { name: "입력칸 테두리", token: "control", swatch: "bg-control" },
  { name: "구분선", token: "line", swatch: "bg-line" },
  { name: "연한 면", token: "fill", swatch: "bg-fill" },
  { name: "빈자리, 챙길 일", token: "signal", swatch: "bg-signal" },
];

const STATUSES: Match["status"][] = ["바로 배치 가능", "자리 조정 필요", "답을 기다리는 중", "맞는 자리 없음"];

/** 기초 점검용 화면. 1차 제작에서 로그인과 배치판으로 바뀐다. */
export default function FoundationPage() {
  const now = countSeats(saesol);
  const matches = saesol.applicants.map((a) => matchApplicant(a, saesol));
  const swap = matches.flatMap((m) => (m.status === "자리 조정 필요" ? m.swaps : []))[0];
  const after = countSeats(saesol, {
    moves: [{ staffId: swap.staff.id, to: swap.to }],
    joins: [swap.from],
  });

  return (
    <main className="mx-auto flex w-full max-w-page flex-col gap-14 px-6 pt-9 pb-14">
      <header className="flex flex-col gap-1.5">
        <p className="text-label font-bold">Welcru</p>
        <h1 className="text-page font-bold">지금 빈자리는 {totalGap(now)}명입니다</h1>
        <p className="text-sub">
          기초를 점검하는 화면입니다. 가상 사업장 {saesol.name}의 데이터로 계산했고, 1차 제작에서 배치판으로 바뀝니다.
        </p>
      </header>

      <Section title="시간대별 빈자리">
        <PlanPreview now={now} after={after} />
      </Section>

      <Section title={`지원자 ${saesol.applicants.length}명`}>
        <DataTable
          caption="지원자 상태별 인원"
          rows={STATUSES}
          rowKey={(s) => s}
          columns={[
            { head: "상태", cell: (s) => s },
            { head: "인원", cell: (s) => `${matches.filter((m) => m.status === s).length}명` },
          ]}
        />
      </Section>

      <Section title="색">
        <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
          {COLORS.map((c) => (
            <li key={c.token} className="flex flex-col gap-2">
              <span className={`h-16 rounded-item ${c.swatch}`} />
              <span className="text-label">{c.name}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="글자">
        <p className="text-page font-bold">화면 제목 34</p>
        <p className="text-title font-bold">강조 문장 22</p>
        <p className="text-section font-bold">구역 제목 18</p>
        <p>본문 16. 평소 읽는 글은 이 크기입니다.</p>
        <p className="text-note text-sub">보조 설명 14</p>
      </Section>

      <Section title="버튼과 입력칸">
        <div className="flex flex-wrap gap-2">
          <Button>주요 버튼</Button>
          <Button tone="secondary">보조 버튼</Button>
          <Button disabled>누를 수 없음</Button>
        </div>
        <TextField label="입력칸" placeholder="이름으로 찾기" className="max-w-[360px]" />
        <div className="flex flex-col items-start gap-4 rounded-panel bg-ink p-7 text-white">
          <p className="text-title font-bold">
            {swap.staff.name} 님이 {swap.to}로 옮기면 {swap.from}에 새 지원자가 들어갈 수 있습니다
          </p>
          <p className="text-label text-on-ink-sub">꼭 결정해야 하는 일 하나만 검정 면에 둡니다.</p>
          <Button tone="inverse">검정 면 위 버튼</Button>
        </div>
      </Section>
    </main>
  );
}
