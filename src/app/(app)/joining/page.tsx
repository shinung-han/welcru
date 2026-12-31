import { Shell } from "@/components/shell";
import { JoiningView } from "./joining-view";

export default async function Page({ searchParams }: PageProps<"/joining">) {
  const { who } = await searchParams;
  return <Shell width="wide"><JoiningView start={typeof who === "string" ? who : undefined} /></Shell>;
}
