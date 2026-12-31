import { Shell } from "@/components/shell";
import { StaffPersonView } from "./staff-person-view";

export default async function StaffPersonPage({ params }: PageProps<"/staff/[id]">) {
  // 근무표에서 새로 들어온 직원은 주소에 한글 이름이 들어간다.
  return <Shell><StaffPersonView id={decodeURIComponent((await params).id)} /></Shell>;
}
