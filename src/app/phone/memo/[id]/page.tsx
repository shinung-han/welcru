import { PhoneFrame } from "@/components/phone-frame";
import { ManagerMemo } from "./manager-memo";

export default async function Page({ params }: PageProps<"/phone/memo/[id]">) {
  const { id } = await params;
  return <PhoneFrame backTo={`/interview/${id}`}><ManagerMemo id={id} /></PhoneFrame>;
}
