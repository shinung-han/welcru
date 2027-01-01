import { CalendarClock, ArrowLeftRight, ClipboardCheck, Clock, MessageSquare, Phone, RotateCcw, Send, Sprout, Table2, Users, type LucideIcon } from "lucide-react";

/** 일의 종류마다 아이콘 하나. 휴대폰 화면도 함께 쓴다. */
export const ICONS: Record<string, LucideIcon> = {
  "다시 확인할 합격 의견": RotateCcw, "자리 조정": ArrowLeftRight, "새 지원자": Users, "면접 일정 다시 잡기": CalendarClock, "다시 볼 지원자": RotateCcw, "내 휴대폰으로 보낼 문자": MessageSquare, "전화할 사람": Phone,
  "결정이 늦어진 지원자": Clock, "결과 안내": Send, "입사와 30일": Sprout, "확인할 합격 의견": ClipboardCheck, "근무표에서 읽지 못한 칸": Table2,
};
