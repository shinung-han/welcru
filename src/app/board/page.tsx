import { Shell } from "@/components/shell";
import { BoardView } from "./board-view";

export default function BoardPage() {
  return <Shell active="/board"><BoardView /></Shell>;
}
