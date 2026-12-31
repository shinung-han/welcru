import { Shell } from "@/components/shell";
import { PersonView } from "./person-view";

export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  return <Shell active="/people"><PersonView id={(await params).id} /></Shell>;
}
