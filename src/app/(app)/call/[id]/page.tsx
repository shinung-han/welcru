import { Shell } from "@/components/shell";
import { CallView } from "./call-view";

export default async function Page({ params }: PageProps<"/call/[id]">) {
  return <Shell width="reading"><CallView id={(await params).id} /></Shell>;
}
