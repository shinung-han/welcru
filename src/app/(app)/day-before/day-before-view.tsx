"use client";

import { CELLS, ColumnHead } from "@/components/column-head";
import { wantText } from "@/domain/department";
import { CalendarDays, CalendarPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActDialog } from "@/components/act-dialog";
import { ButtonLink, smallLook } from "@/components/button";
import { CallLink } from "@/components/call-link";
import { Tie } from "@/components/tie";
import { PageTitle } from "@/components/page-title";
import { addDays, formatClock, formatDay, formatDayFull } from "@/domain/dates";
import { freeTimes, interviewsOf, nextInterviewDay } from "@/domain/interview";
import { matchApplicant, unclearItems } from "@/domain/matching";
import { proposeInterview } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

export function DayBeforeView() {
  const w = useWorkplace();
  const [acting, setActing] = useState("");
  const day = nextInterviewDay(w);
  const when = day === addDays(w.today, 1) ? "내일" : formatDayFull(day);
  const all = interviewsOf(w);
  const list = all.filter(({ i }) => i.on === day);
  const moved = all.filter(({ i }) => i.movedFrom?.startsWith(day) && i.on !== day);
  const yes = list.filter(({ i }) => i.reply === "참석").length;
  const later = w.applicants.filter((a) => a.later?.before?.startsWith(day) && !a.outcome);
  const at = freeTimes(w, day)[0];
  const free = at ? { on: day, at } : undefined;
  const people = w.applicants
    .filter((a) => !a.interview && !a.later && !a.outcome && !unclearItems(a).length && matchApplicant(a, w).status === "바로 배치 가능")
    .slice(0, 3);
  const TEXT = { 참석: "온다고 답함", 기다림: "아직 답이 없음", "보내기 전": "안내 문자를 아직 안 보냄" };
  /** 휴대폰에서는 왼쪽에 시각, 오른쪽에 나머지를 차례로 쌓는다. */
  const card = "max-sm:grid-cols-[104px_minmax(0,1fr)] max-sm:py-3 max-sm:*:not-first:col-start-2 max-sm:*:first:text-label max-sm:*:first:whitespace-nowrap";
  const columns = "grid items-center gap-x-3.5 max-sm:gap-x-2 sm:max-lg:gap-x-2.5 sm:max-lg:grid-cols-[96px_72px_104px_minmax(0,1fr)_196px] sm:max-lg:text-label lg:min-w-[720px] lg:grid-cols-[110px_90px_130px_minmax(150px,1fr)_250px]";
  return (
    <>
      <PageTitle back={{ href: "/today", label: "오늘 할 일" }} title={list.length ? `${when} 면접 ${list.length}명 중 ${yes}명이 온다고 답했습니다` : `${when}은 면접이 없습니다`}>
        {list.length > 0 && (yes === list.length ? "모두 확인했습니다." : "답이 없는 사람에게만 전화하거나 문자한 뒤 들은 답을 적습니다.")}
      </PageTitle>
      {list.length + moved.length + later.length > 0 && (
        <div className="relative overflow-x-auto overscroll-x-contain">
          <div className={`${columns} max-sm:hidden border-b border-line pb-2.5 text-note text-sub`}><ColumnHead>시간</ColumnHead><ColumnHead>이름</ColumnHead><ColumnHead>부서와 시간대</ColumnHead><ColumnHead>답</ColumnHead><ColumnHead>할 일</ColumnHead></div>
          <ul>
            {[...list, ...moved].map(({ a, i }) => {
              const gone = i.on !== day;
              const at = gone ? i.movedFrom!.split(" ")[1] : i.at;
              return (
                <li key={a.id} className={`${columns} ${card} min-h-[60px] border-b border-line ${CELLS.sm} ${gone ? "text-sub" : ""}`}>
                  <span>{formatClock(at)}</span>
                  <Link href={`/people/${a.id}`} className="flex min-h-11 items-center font-semibold sm:justify-center hover:underline">{a.name}</Link>
                  <span className="max-sm:text-label max-sm:text-sub">{wantText(w, a).replace(" 가능", "")}</span>
                  <span className={!gone && i.reply !== "참석" ? "text-signal" : ""}>{gone ? `${formatDay(i.on)}로 옮김` : i.silentOn && i.reply === "기다림" ? "다시 물었지만 답 없음" : TEXT[i.reply]}</span>
                  {gone ? <span>빈 시간이 생김</span>
                    : (
                      <span className="flex items-center gap-3 max-sm:flex-row-reverse max-sm:justify-end max-sm:pt-1 sm:justify-center">
                        {i.reply === "기다림" ? <CallLink phone={a.phone} className="flex min-h-11 items-center underline">전화하기</CallLink>
                            : i.reply === "참석" && <Link href={`/interview/${a.id}`} className="flex min-h-11 items-center underline">면접 메모</Link>}
                        <button type="button" onClick={() => setActing(a.id)} className={smallLook}>{i.reply === "보내기 전" ? "문자 보내기" : i.reply === "참석" ? "답 바꾸기" : "답 기록"}</button>
                      </span>
                    )}
                </li>
              );
            })}
            {later.map((a) => (
              <li key={a.id} className={`${columns} ${card} min-h-[60px] border-b border-line text-sub ${CELLS.sm}`}>
                <span>{formatClock(a.later!.before!.slice(11))}</span>
                <Link href={`/people/${a.id}`} className="flex min-h-11 items-center font-semibold sm:justify-center hover:underline">{a.name}</Link>
                <span className="max-sm:text-label max-sm:text-sub">{wantText(w, a).replace(" 가능", "")}</span>
                <span><Tie>일정 변경 요청, {formatDay(a.later!.from)}에 다시 연락</Tie></span>
                <span>빈 시간이 생김</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {free && people.length > 0 && (
        <section className="flex flex-col gap-4 rounded-panel bg-fill p-7 max-sm:p-5">
          <div>
            <h2 className="text-title font-bold"><Tie>{when} {formatClock(free.at)}가 비었습니다</Tie></h2>
            <p className="text-sub">조건은 확인했지만 면접 시간을 아직 정하지 못한 지원자입니다.</p>
          </div>
          <ul className="grid gap-3 md:grid-cols-3">
            {people.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-item bg-white px-5 py-3.5">
                <span><strong className="block font-semibold">{a.name}</strong><span className="text-note text-sub">{wantText(w, a)}</span></span>
                <button type="button" onClick={() => updateWorkplace(proposeInterview(a.id, free), { kind: "지원자", text: `${a.name} 님에게 ${formatDay(free.on)} 면접을 제안하는 문자를 준비함` })} className="press flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill bg-ink px-4 text-label font-semibold text-white">
                  <CalendarPlus aria-hidden className="size-4" />제안하기
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {acting && <ActDialog ids={[acting]} mode="답" onClose={() => setActing("")} />}
      <div><ButtonLink tone="secondary" icon={CalendarDays} href="/calendar">캘린더</ButtonLink></div>
    </>
  );
}
