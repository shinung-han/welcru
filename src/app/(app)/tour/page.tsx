import { ClipboardPaste, FolderOpen, GitCompareArrows, IdCard, ImageUp, LayoutGrid, ListChecks, MessageSquare, NotebookPen, NotebookText, RotateCcw, Smartphone, Table2, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { QuickTour } from "@/components/quick-tour";
import { ResetButton } from "@/components/reset-button";
import { SceneButtons } from "@/components/scene-buttons";
import { Shell } from "@/components/shell";
import { SectionTitle } from "@/components/section-title";

const STEPS: { href: string; icon: LucideIcon; title: string; text: string }[] = [
  { href: "/board", icon: LayoutGrid, title: "빈자리 확인하기", text: "어느 시간대에 몇 명이 부족한지 봅니다" },
  { href: "/people/add", icon: ImageUp, title: "캡처로 지원자 추가하기", text: "명단을 만들고 잘린 연락처를 알려 줍니다" },
  { href: "/today", icon: ListChecks, title: "오늘 할 일 처리하기", text: "근무자를 옮겨 자리를 맞추고, 필요한 사람에게만 전화합니다" },
  { href: "/messages", icon: MessageSquare, title: "내 휴대폰으로 문자 보내기", text: "준비된 문구를 복사하거나 문자 앱으로 열고, 보냈다고 표시합니다" },
  { href: "/people?status=새+지원자", icon: Users, title: "지원자 고르기", text: "여러 명을 골라 질문, 면접 제안, 보류, 불합격을 한꺼번에 처리합니다" },
  { href: "/reply/applicant-40", icon: ClipboardPaste, title: "받은 답장 적기", text: "답장을 붙여 넣으면 근무 조건을 항목별로 나눠 줍니다" },
  { href: "/calendar", icon: NotebookPen, title: "면접 메모를 항목별로 나누기", text: "내일 만날 하늘찬 님을 눌러 메모와 점수를 적습니다" },
  { href: "/compare?shift=D", icon: GitCompareArrows, title: "지원자를 비교하고 함께 결정하기", text: "의견과 이유를 남기고 역할을 바꿔 승인합니다" },
  { href: "/report/daily", icon: NotebookText, title: "업무일지 초안 만들기", text: "그날 기록에 메모를 더해 정리하고, 엑셀에 붙여 넣을 수 있게 복사합니다" },
  { href: "/staff", icon: IdCard, title: "직원과 부서 관리하기", text: "부서와 시간대로 찾고, 정보를 고치고, 퇴사 예정을 적습니다" },
  { href: "/phone/today", icon: Smartphone, title: "휴대폰으로 처리하기", text: "이동 중인 관리자가 보는 화면입니다" },
];

export default function TourPage() {
  return (
    <Shell width="list">
      <PageTitle title="빈자리부터 새 동료가 자리 잡을 때까지">
        이름과 숫자는 모두 가상입니다. 문자는 앱이 보내지 않고, 관리자가 자기 휴대폰으로 보낸 뒤 기록합니다.
      </PageTitle>
      <QuickTour />
      <h2 className="-mb-6 text-title font-bold">더 자세히 보기</h2>
      <ol className="rise">
        {STEPS.map((s, i) => (
          <li key={s.href}>
            <Link href={s.href} className="press grid min-h-[72px] grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-2 row-hover">
              <span className="relative flex size-9 items-center justify-center rounded-pill bg-fill"><s.icon aria-hidden className="size-[17px]" /><span className="sr-only">{i + 1}번째</span></span>
              <span>
                <strong className="font-semibold">{s.title}</strong>
                <span className="block text-label text-sub">{s.text}</span>
              </span>
              <span className="text-sub">열기</span>
            </Link>
          </li>
        ))}
      </ol>
      <section className="flex flex-col gap-5 rounded-panel bg-fill p-7">
        <div>
          <h2 className="text-title font-bold">날짜 넘기기</h2>
          <p className="text-sub">가상 인물들이 그동안의 일을 대신 채웁니다. 직접 정한 것은 바꾸지 않습니다.</p>
        </div>
        <SceneButtons />
      </section>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="flex flex-col items-start gap-3.5 rounded-panel bg-fill p-7">
          <div>
            <SectionTitle icon={FolderOpen}>예시 자료</SectionTitle>
            <p className="text-sub">준비된 파일로 바로 넣어 볼 수 있습니다.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink tone="inverse" icon={ImageUp} href="/people/add">예시 캡처</ButtonLink>
            <ButtonLink tone="inverse" icon={Table2} href="/roster?example=1">예시 근무표</ButtonLink>
          </div>
        </section>
        <section className="flex flex-col items-start gap-3.5 rounded-panel bg-fill p-7">
          <div>
            <SectionTitle icon={RotateCcw}>처음부터 다시</SectionTitle>
            <p className="text-sub">바꾼 내용을 모두 지우고 1월 14일 아침으로 돌아갑니다.</p>
          </div>
          <ResetButton tone="inverse" />
        </section>
      </div>
    </Shell>
  );
}
