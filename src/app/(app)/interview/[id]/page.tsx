import { Shell } from "@/components/shell";
import { InterviewView } from "./interview-view";

export default async function Page({ params }: PageProps<"/interview/[id]">) {
  return <Shell width="page"><InterviewView id={(await params).id} /></Shell>;
}
