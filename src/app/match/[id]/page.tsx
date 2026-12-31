import { Shell } from "@/components/shell";
import { MatchView } from "./match-view";

export default async function MatchPage({ params }: PageProps<"/match/[id]">) {
  return <Shell active="/people" width="reading"><MatchView id={(await params).id} /></Shell>;
}
