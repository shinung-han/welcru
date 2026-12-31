import { PhoneFrame } from "@/components/phone-frame";
import { ManagerCall } from "./manager-call";

export default async function Page({ params }: PageProps<"/phone/call/[id]">) {
  const { id } = await params;
  return <PhoneFrame backTo={`/call/${id}`}><ManagerCall id={id} /></PhoneFrame>;
}
