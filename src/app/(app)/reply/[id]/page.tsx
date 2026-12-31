import { Shell } from "@/components/shell";
import { ReplyView } from "./reply-view";

export default async function ReplyPage({ params }: PageProps<"/reply/[id]">) {
  return <Shell><ReplyView id={(await params).id} /></Shell>;
}
