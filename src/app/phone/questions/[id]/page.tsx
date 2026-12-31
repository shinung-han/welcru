import { PhoneFrame } from "@/components/phone-frame";
import { QuestionsView } from "./questions-view";

export default async function QuestionsPage({ params }: PageProps<"/phone/questions/[id]">) {
  const { id } = await params;
  return <PhoneFrame backTo={`/people/${id}`}><QuestionsView id={id} /></PhoneFrame>;
}
