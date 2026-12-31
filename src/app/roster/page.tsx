import { Shell } from "@/components/shell";
import { RosterView } from "./roster-view";

export default async function RosterPage({ searchParams }: PageProps<"/roster">) {
  const { example } = await searchParams;
  return <Shell active="/board" width="wide"><RosterView loadExample={example === "1"} /></Shell>;
}
