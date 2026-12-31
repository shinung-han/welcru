import { PhoneFrame } from "@/components/phone-frame";
import { ManagerToday } from "./manager-today";

export default function Page() {
  return <PhoneFrame backTo="/today"><ManagerToday /></PhoneFrame>;
}
