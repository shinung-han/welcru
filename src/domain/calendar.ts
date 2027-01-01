import { addDays, daysInMonth, formatDayFull } from "./dates";
import { formatClock } from "./dates";
import { interviewsOf } from "./interview";
import { dueOf, TALK_STEPS, trainingDays, trainingPayday } from "./onboarding";
import { deptName, placeName } from "./department";
import { shiftNames } from "./shift-name";
import { tasksOf } from "./today";
import type { IsoDate, Workplace } from "./types";

export const EVENT_KINDS = ["면접", "교육과 발령", "퇴사", "30일 점검"] as const;
export type CalendarEvent = {
  on: IsoDate; kind: (typeof EVENT_KINDS)[number] | "기타"; time: string; name: string; text: string; href: string; signal?: boolean;
};

export function eventsOf(w: Workplace): CalendarEvent[] {
  const events: CalendarEvent[] = interviewsOf(w).map(({ a, i }) => {
    const base = { on: i.on, kind: "면접" as const, time: i.at, name: a.name };
    const want = a.erased ? "" : `${deptName(w.departments, a.dept)}${a.answers ? ` ${shiftNames(w.shifts, a.answers.shifts)}` : ""}, `;
    if (i.on < w.today || i.attended !== undefined) {
      const need = i.attended && !a.outcome && !a.request;
      const text = i.attended === false ? "오지 않음" : a.outcome ? `참석, ${a.outcome.result}` : a.request ? "참석, 소장 확인 중" : i.attended ? "참석, 결정 필요" : "참석 여부 기록 필요";
      return { ...base, text: `${want}${text}`, href: a.erased ? "/people" : `/people/${a.id}`, signal: Boolean(need) || i.attended === undefined };
    }
    const text = { 참석: "온다고 답함", 기다림: i.silentOn ? "답이 없어 다시 확인" : "아직 답이 없음", "보내기 전": "문자를 아직 안 보냄" }[i.reply];
    return { ...base, text: `${want}${text}`, href: i.reply === "보내기 전" ? "/messages" : `/interview/${a.id}`, signal: i.reply !== "참석" };
  });
  for (const a of w.applicants) {
    if (a.later && !a.outcome) events.push({ on: a.later.from, kind: "기타", time: "", name: `${a.name} 면접 다시 잡기`, text: a.later.wish, href: `/people/${a.id}`, signal: a.later.from <= w.today });
    if (a.outcome?.result === "보류" && a.outcome.againOn && !a.erased) events.push({ on: a.outcome.againOn, kind: "기타", time: "", name: `${a.name} 다시 보기`, text: `보류: ${a.outcome.reason}`, href: `/people/${a.id}`, signal: a.outcome.againOn <= w.today });
  }
  for (const p of w.staff) {
    if (p.lastDay) events.push({ on: p.lastDay, kind: "퇴사", time: "", name: p.name, text: `${placeName(w, p.dept, p.shift)}, 마지막 근무일`, href: `/staff/${p.id}`, signal: p.lastDay >= w.today });
  }
  for (const p of w.staff) for (const t of p.transfers ?? []) events.push({ on: t.on, kind: "교육과 발령", time: "", name: p.name, text: `${t.fromName}에서 ${t.toName}로 ${t.from.dept === t.to.dept ? "시간대" : "부서"} 이동`, href: `/staff/${p.id}` });
  for (const h of w.hires) {
    const href = `/joining?who=${h.id}`;
    trainingDays(h).forEach((on, i, all) => events.push({ on, kind: "교육과 발령", time: "", name: h.name, text: `교육 ${i + 1}일째${i === all.length - 1 ? ", 마지막 날" : ""}`, href }));
    if (!h.startsOn) continue;
    events.push({ on: h.startsOn, kind: "교육과 발령", time: "", name: h.name, text: `${placeName(w, h.dept, h.shift)} 발령일`, href });
    if (h.left) continue;
    for (const step of TALK_STEPS) {
      const on = dueOf(h, step)!;
      events.push({ on, kind: "30일 점검", time: "", name: h.name, text: `${step} 이야기 나누기${h.done[step] ? ", 마침" : ""}`, href, signal: !h.done[step] && on <= w.today });
    }
  }
  const pay = (dateOf: (h: Workplace["hires"][number]) => IsoDate | null) => Map.groupBy(w.hires.filter((h) => dateOf(h)), (h) => dateOf(h)!);
  for (const [on, list] of pay((h) => dueOf(h, "교육비 신청"))) {
    const left = list.filter((h) => !h.done["교육비 신청"]);
    events.push({ on, kind: "기타", time: "", name: "교육비 신청", text: `${(left.length ? left : list).map((h) => h.name).join(", ")}${left.length ? "" : ", 마침"}`, href: `/joining?who=${(left[0] ?? list[0]).id}`, signal: left.length > 0 && on <= w.today });
  }
  for (const [on, list] of pay((h) => trainingPayday(h, w.payday))) events.push({ on, kind: "기타", time: "", name: "교육비 들어오는 급여일", text: list.map((h) => h.name).join(", "), href: `/joining?who=${list[0].id}` });
  for (const p of w.postings) events.push({ on: p.postedOn, kind: "기타", time: "", name: "공고 올림", text: p.name, href: "/postings" });
  const todo = tasksOf(w, "부소장").length;
  if (todo) events.push({ on: w.today, kind: "기타", time: "", name: `할 일 ${todo}가지`, text: "오늘 할 일에서 봅니다", href: "/today", signal: true });
  return events.sort((a, b) => `${a.on} ${a.time || "99"}`.localeCompare(`${b.on} ${b.time || "99"}`));
}

/** 월요일부터 시작하는 달력 칸. 앞뒤 달의 날짜로 주를 채운다. */
export function monthCells(month: string): IsoDate[] {
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const count = Math.ceil((lead + daysInMonth(month)) / 7) * 7;
  return Array.from({ length: count }, (_, i) => addDays(first, i - lead));
}
export const describeTime = (e: CalendarEvent) => (e.time ? formatClock(e.time) : e.kind === "기타" ? "할 일" : e.kind);
export const dayTitle = formatDayFull;
