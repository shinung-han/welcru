import { Suspense } from "react";
import { FirstGuide } from "@/components/quick-tour";
import { Shell } from "@/components/shell";
import { BoardView } from "./board-view";

export default function BoardPage() {
  return <Shell><BoardView /><Suspense><FirstGuide /></Suspense></Shell>;
}
