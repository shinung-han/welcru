import { Shell } from "@/components/shell";
import { ReviewView } from "./review-view";

export default async function Page({ params }: PageProps<"/review/[id]">) {
  return <Shell width="page"><ReviewView id={(await params).id} /></Shell>;
}
