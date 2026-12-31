import { Shell } from "@/components/shell";
import { CompareView } from "./compare-view";

export default async function Page({ searchParams }: PageProps<"/compare">) {
  const { shift } = await searchParams;
  return <Shell width="wide"><CompareView start={typeof shift === "string" ? shift : undefined} /></Shell>;
}
