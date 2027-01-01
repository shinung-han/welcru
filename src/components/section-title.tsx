import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RollText } from "./roll";

/** 구역의 작은 제목. 늘 아이콘과 글을 함께 둔다. */
export function SectionTitle({ icon: Icon, as: Tag = "h2", className = "", children }: { icon: LucideIcon; as?: "h2" | "h3" | "strong"; className?: string; children: ReactNode }) {
  return (
    <Tag className={`flex items-start gap-2 text-section font-bold ${className}`}>
      <Icon aria-hidden className="mt-1 size-[19px] shrink-0" />
      <span className="min-w-0"><RollText>{children}</RollText></span>
    </Tag>
  );
}
