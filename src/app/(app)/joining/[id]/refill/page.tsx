import { Shell } from "@/components/shell";
import { RefillView } from "./refill-view";

export default async function Page({ params }: PageProps<"/joining/[id]/refill">) {
  return <Shell width="page"><RefillView id={(await params).id} /></Shell>;
}
