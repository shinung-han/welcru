import { RotateCcw } from "lucide-react";
import { PageTitle } from "@/components/page-title";
import { TourScenes } from "@/components/quick-tour";
import { ResetButton } from "@/components/reset-button";
import { SceneButtons } from "@/components/scene-buttons";
import { SectionTitle } from "@/components/section-title";
import { Shell } from "@/components/shell";

export default function TourPage() {
  return (
    <Shell width="list">
      <PageTitle title="3분이면 핵심을 볼 수 있습니다">사업장과 사람, 숫자는 모두 가상입니다. 마음껏 바꿔 보세요.</PageTitle>
      <TourScenes />
      <section className="flex flex-col gap-5 rounded-panel bg-fill p-7 max-sm:p-5">
        <div>
          <h2 className="text-title font-bold">날짜 넘기기</h2>
          <p className="text-sub">그동안의 일은 가상 인물들이 대신 채웁니다. 직접 정한 것은 바뀌지 않습니다.</p>
        </div>
        <SceneButtons />
      </section>
      <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <SectionTitle icon={RotateCcw}>처음부터 다시</SectionTitle>
          <p className="text-sub">바꾼 내용을 모두 지우고 <span className="whitespace-nowrap">1월 14일</span> 아침으로 돌아갑니다.</p>
        </div>
        <ResetButton />
      </section>
    </Shell>
  );
}
