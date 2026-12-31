import { PhoneFrame } from "@/components/phone-frame";
import { MoveView } from "./move-view";

export default async function MovePage({ params, searchParams }: PageProps<"/phone/move/[id]">) {
  const { id } = await params;
  const { from } = await searchParams;
  return <PhoneFrame backTo={typeof from === "string" ? `/match/${encodeURIComponent(from)}` : "/board"}><MoveView id={id} /></PhoneFrame>;
}
