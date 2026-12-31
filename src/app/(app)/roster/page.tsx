import { Shell } from "@/components/shell";
import { RosterView } from "./roster-view";

export default async function RosterPage({ searchParams }: PageProps<"/roster">) {
  const { example, date, staff } = await searchParams;
  const text = (v: unknown) => (typeof v === "string" ? v : undefined);
  return <Shell width="wide"><RosterView key={`${date} ${staff}`} loadExample={example === "1"} date={text(date)} staffId={text(staff)} /></Shell>;
}
