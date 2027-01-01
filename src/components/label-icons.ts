import {
  ArrowDownWideNarrow, ArrowLeftRight, Ban, Building2, CalendarCheck, CalendarClock, CalendarDays, Check, CheckCheck, CircleCheck, ClipboardCheck, ClipboardPaste, Clock,
  DoorOpen, Eye, FileSpreadsheet, History, Hourglass, ImageUp, LayoutGrid, List, ListChecks, ListTodo, Lock, Megaphone, MessageSquare, NotebookPen, PenLine, Phone, RotateCcw, Send,
  ShieldCheck, Sprout, Trash2, UserCheck, UserMinus, UserPlus, UserRound, Users, UserX, X, type LucideIcon,
} from "lucide-react";

/** 나누어 보기와 선택 버튼, 다음 할 일 버튼의 아이콘. 같은 말에는 어느 화면에서나 같은 아이콘을 쓴다. */
const ICONS: Record<string, LucideIcon> = {
  모두: Users, 재직: UserCheck, "재직 유지": UserCheck, "퇴사 예정": UserMinus, 퇴사: DoorOpen,
  전체: List, "새 지원자": UserPlus, "바로 배치 가능": CircleCheck, "자리 조정 필요": ArrowLeftRight, "답을 기다리는 중": Hourglass, "맞는 자리 없음": Ban, "확인할 답 있음": Phone, "다시 온 지원자": History,
  "결과 정해짐": ClipboardCheck, 합격: CircleCheck, 보류: Clock, 불합격: X, 삭제: Trash2, "입사 포기": UserX,
  "모집 중": Megaphone, 마감: Lock,
  정원: Users, 시간대: Clock, 부서: Building2, "면접과 급여일": CalendarClock,
  결정: ClipboardCheck, 배치: LayoutGrid, 지원자: Users, 문자: MessageSquare, 입사: Sprout,
  "7일 안에 지울 기록": Trash2, "동의한 기록": ShieldCheck,
  "면접 본 순서": CalendarDays, "합계 높은 순": ArrowDownWideNarrow,
  "보낼 문자": Send, "보낸 문자": CheckCheck,
  면접: NotebookPen, "교육과 발령": Sprout, "30일 점검": ListChecks,
  "캡처 올리기": ImageUp, "복사해서 붙여넣기": ClipboardPaste, "엑셀 파일": FileSpreadsheet, "같은 사람": UserCheck, "다른 사람": UserX,
  배치판: LayoutGrid, "오늘 할 일": ListTodo,
  "본인 요청": UserRound, "회사 조치": Building2,
  계속: Check, "옮기고 싶음": ArrowLeftRight, "그만두고 싶음": DoorOpen,
  "새 날짜를 정했음": CalendarCheck, "아직 못 정했음": CalendarClock,
  // 다음 할 일 버튼 (src/domain/next-step.ts)
  "문자 보내기": MessageSquare, "문자 준비": MessageSquare, "질문 문자": MessageSquare, "결과 안내": Send, "다시 보기": RotateCcw, "의견 보기": Eye, "내용 보기": Eye, 확인: Check, 승인: Check,
  "일정 잡기": CalendarClock, "면접 제안": CalendarClock, "면접 메모": NotebookPen, 통화: Phone, "자리 맞추기": ArrowLeftRight, "답 기록": PenLine, "답장 기록": PenLine,
};
/** 뒤에 붙은 숫자("재직 92")를 뺀 이름 */
export const plainLabel = (label: string) => label.replace(/ \d+$/, "");
export const iconOf = (label: string): LucideIcon | undefined => ICONS[plainLabel(label)];
