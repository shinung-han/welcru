import { Shell } from "@/components/shell";
import { MessagesView } from "./messages-view";

export default async function Page({ searchParams }: PageProps<"/messages">) {
  const { open } = await searchParams;
  return <Shell><MessagesView start={typeof open === "string" ? open : undefined} /></Shell>;
}
