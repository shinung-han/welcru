import {
  Activity, Armchair, Building2, CalendarArrowUp, CalendarCheck, CalendarClock, CalendarDays, CalendarX, CheckCheck, CircleDot, Clock, FileX, List, ListTodo, Megaphone, MessageSquare, MessageSquareText, NotebookText, Phone,
  PhoneForwarded, StickyNote, Target, Trash2, UserCheck, UserRound, Users, type LucideIcon,
} from "lucide-react";

/**
 * 표의 머리글과 내용은 모두 가운데에 맞춘다. 왼쪽으로 되돌리려면 이 두 값만 "justify-start"와 "text-left"로 바꾼다.
 * sm, lg, xl은 그 너비부터 표가 되고 좁은 화면에서는 왼쪽으로 읽는 목록인 곳에 쓴다.
 */
const ALIGN = "justify-center";
export const CELLS = { all: "text-center", sm: "sm:text-center", lg: "lg:text-center", xl: "xl:text-center" };

/** 표 머리글의 아이콘. 같은 말에는 어느 표에서나 같은 아이콘을 쓴다. 여기 없는 말은 글만 보인다. */
const ICONS: Record<string, LucideIcon> = {
  이름: UserRound, 부서: Building2, 시간대: Clock, 주말: CalendarDays, 연락처: Phone, 입사일: CalendarCheck, "알아 둘 것": StickyNote,
  상태: CircleDot, 시작일: CalendarClock, "다음 할 일": ListTodo, "할 일": ListTodo,
  자리: Armchair, 지금: Activity, 발령일: CalendarCheck, "끝낸 일": CheckCheck,
  구분: List, 내용: NotebookText,
  공고: Megaphone, "부서와 시간대": Building2, "올린 날": CalendarArrowUp, 지원자: Users,
  "지우는 것": Trash2, 이유: MessageSquareText, "지우는 날": CalendarX,
  "다음에 연락해도 되는지": PhoneForwarded, "서류 파기 예정일": FileX,
  시각: Clock, 시간: Clock, 답: MessageSquare,
  정원: Target, "정해진 사람": UserCheck, "시작 예정": CalendarClock, "남는 빈자리": Armchair, "채워짐 / 평일 정원": Target,
};

/** 표 머리글 한 칸. 모든 표가 이것을 쓴다. */
export function ColumnHead({ children }: { children: string }) {
  const Icon = ICONS[children];
  return <span className={`flex items-center gap-1 whitespace-nowrap ${ALIGN}`}>{Icon && <Icon aria-hidden className="size-3.5 shrink-0 max-sm:hidden" />}{children}</span>;
}
