import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { PageTitle } from "@/components/page-title";
import { ResetButton } from "@/components/reset-button";
import { Shell } from "@/components/shell";

const STEPS = [
  { href: "/board", title: "빈자리 확인하기", text: "어느 시간대에 몇 명이 부족한지 봅니다" },
  { href: "/postings/new", title: "공고 초안 만들기", text: "빈자리에 맞춘 공고를 복사해 갑니다" },
  { href: "/people/add?example=capture", title: "캡처로 지원자 추가하기", text: "명단을 만들고 잘린 연락처를 알려 줍니다" },
  { href: "/people?status=답을+기다리는+중", title: "지원자가 되어 질문에 답하기", text: "답하면 맞는 자리가 바로 계산됩니다" },
  { href: "/people?status=자리+조정+필요", title: "근무자를 옮겨 자리 맞추기", text: "E만 가능한 지원자를 받을 방법을 고릅니다" },
];

export default function TourPage() {
  return (
    <Shell active="/tour" width="list">
      <PageTitle title="5분이면 한 바퀴 돌아볼 수 있습니다">
        순서대로 눌러 보세요. 이름과 숫자는 모두 가상이고 실제 문자는 나가지 않습니다.
      </PageTitle>
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.href}>
            <Link href={s.href} className="grid min-h-[72px] grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-line py-2 hover:bg-hover">
              <strong className="text-figure font-bold">{i + 1}</strong>
              <span>
                <strong className="font-semibold">{s.title}</strong>
                <span className="block text-label text-sub">{s.text}</span>
              </span>
              <span className="text-sub">열기</span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="flex flex-col items-start gap-3.5 rounded-panel bg-fill p-7">
          <div>
            <h2 className="text-section font-bold">예시 자료</h2>
            <p className="text-sub">준비된 파일로 바로 넣어 볼 수 있습니다.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink tone="inverse" href="/people/add?example=capture">예시 캡처 넣기</ButtonLink>
            <ButtonLink tone="inverse" href="/roster?example=1">예시 근무표 넣기</ButtonLink>
          </div>
        </section>
        <section className="flex flex-col items-start gap-3.5 rounded-panel bg-fill p-7">
          <div>
            <h2 className="text-section font-bold">처음부터 다시</h2>
            <p className="text-sub">바꾼 내용을 모두 지우고 1월 14일 아침으로 돌아갑니다.</p>
          </div>
          <ResetButton tone="inverse" />
        </section>
      </div>
    </Shell>
  );
}
