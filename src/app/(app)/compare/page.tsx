import { Shell } from "@/components/shell";
import { CompareView } from "./compare-view";

export default async function Page({ searchParams }: PageProps<"/compare">) {
  const { shift } = await searchParams;
  return <Shell><CompareView start={typeof shift === "string" ? shift : undefined} /></Shell>;
}
