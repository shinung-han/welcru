import { PhoneFrame } from "@/components/phone-frame";
import { InterviewReply } from "./interview-reply";

export default async function Page({ params }: PageProps<"/phone/interview/[id]">) {
  const { id } = await params;
  return <PhoneFrame backTo={`/people/${id}`}><InterviewReply id={id} /></PhoneFrame>;
}
