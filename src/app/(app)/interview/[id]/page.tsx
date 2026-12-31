import { Shell } from "@/components/shell";
import { InterviewView } from "./interview-view";

export default async function Page({ params, searchParams }: PageProps<"/interview/[id]">) {
  // 체험 안내에서 열면 예시 메모가 적힌 채로 시작한다.
  const sample = (await searchParams).example === "memo";
  return <Shell width="page"><InterviewView id={(await params).id} sample={sample} /></Shell>;
}
