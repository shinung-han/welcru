import { Shell } from "@/components/shell";
import { AddView } from "./add-view";

export default async function AddPeoplePage({ searchParams }: PageProps<"/people/add">) {
  const { example } = await searchParams;
  return <Shell><AddView startWithExample={example === "capture"} /></Shell>;
}
