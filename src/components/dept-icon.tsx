import {
  Accessibility, Ambulance, Baby, BedSingle, BrushCleaning, Building2, Car, ClipboardList, DoorOpen, FlaskConical, Headset, HeartPulse, Microscope, Package, Pill, ScanLine, Shield, Shirt, Stethoscope,
  Syringe, Truck, Users, Utensils, Wrench, type LucideIcon,
} from "lucide-react";
import { createElement } from "react";
import { deptIconOf, type DeptIconId } from "@/domain/dept-icon";
import type { Department } from "@/domain/types";

export const DEPT_PICTURES: Record<DeptIconId, LucideIcon> = {
  wheelchair: Accessibility, bed: BedSingle, ambulance: Ambulance, flask: FlaskConical, microscope: Microscope, scan: ScanLine,
  pill: Pill, syringe: Syringe, stethoscope: Stethoscope, heart: HeartPulse, baby: Baby, headset: Headset,
  package: Package, truck: Truck, shirt: Shirt, brush: BrushCleaning, utensils: Utensils, wrench: Wrench,
  shield: Shield, car: Car, clipboard: ClipboardList, door: DoorOpen, users: Users, building: Building2,
};

export const deptPicture = (d: Pick<Department, "name" | "icon">) => DEPT_PICTURES[deptIconOf(d)];

/** 부서를 대표해서 한 번 보여 주는 곳(부서 고르기, 부서별 제목과 인원)의 이름과 아이콘. 사람마다 되풀이되는 목록에는 이름만 쓴다. */
export function DeptLabel({ d, className = "" }: { d: Pick<Department, "name" | "icon">; className?: string }) {
  return <span className={`inline-flex max-w-full min-w-0 items-center align-bottom ${className}`}>{createElement(deptPicture(d), { "aria-hidden": true, className: "size-[1.05em] shrink-0" })}<span className="min-w-0 truncate">{d.name}</span></span>;
}
