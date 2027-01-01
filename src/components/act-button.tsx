import type { Action, Mode } from "@/domain/next-step";
import { Button, ButtonLink } from "./button";
import { iconOf } from "./label-icons";

/** 다음 할 일 버튼. 창을 열거나 그 화면으로 간다. */
export function ActButton({ action, onMode, tone, className }: { action: Action; onMode: (m: Mode) => void; tone: "primary" | "secondary" | "inverse"; className?: string }) {
  const icon = iconOf(action.label);
  return "href" in action
    ? <ButtonLink tone={tone} icon={icon} href={action.href} className={className}>{action.label}</ButtonLink>
    : <Button tone={tone} icon={icon} onClick={() => onMode(action.mode)} className={className}>{action.label}</Button>;
}
