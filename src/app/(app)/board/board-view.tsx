"use client";

import { deptPicture } from "@/components/dept-icon";
import { CELLS, ColumnHead } from "@/components/column-head";
import { ArrowRight, Eye, ListTodo, Undo2, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { FindStaff } from "@/components/find-staff";
import { PageTitle } from "@/components/page-title";
import { CountRow } from "@/components/rows";
import { ChoiceGroup } from "@/components/choice-group";
import { formatHours } from "@/domain/dates";
import { deptName, hoursOf, placeName, shiftsOf } from "@/domain/department";
import { staffState } from "@/domain/staff";
import { activeSwapOf, matchApplicant, overHires, swapsForHire } from "@/domain/matching";
import { capacityOf, countSeats, planOf, totalGap, totalOver } from "@/domain/seats";
import { hoursText, shiftName } from "@/domain/shift-name";
import { buildTimeline } from "@/domain/timeline";
import type { SwapCase, Workplace } from "@/domain/types";
import { PEOPLE_STATUSES, statusOf, tasksOf } from "@/domain/today";
import { plannedMove } from "@/domain/transfer";
import { Roll } from "@/components/roll";
import { useDemo } from "@/state/store";
import { SectionTitle } from "@/components/section-title";
import { usePhone } from "@/state/use-phone";
import { BoardPhone } from "./board-phone";
import { SeatDialog } from "./seat-dialog";

/** 검정 면에 띄울 자리 조정 하나. 답이 온 것, 묻는 중, 새로 제안할 것 순서다. */
function nextSwap(w: Workplace) {
  const ORDER: SwapCase["status"][] = ["동의", "상담 원함", "묻는 중"];
  const open = w.swaps
    .filter((c) => ORDER.includes(c.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))[0];
  if (open) {
    const applicant = w.applicants.find((a) => a.id === open.applicantId);
    const staff = w.staff.find((p) => p.id === open.staffId);
    if (applicant && staff && (!applicant.outcome || w.hires.some((h) => h.applicantId === applicant.id && !h.left))) return { applicant, staff, from: open.from, to: open.to, toDept: open.toDept, status: open.status };
  }
  // 정원을 넘겨 합격한 사람의 자리부터 맞춘다.
  for (const h of overHires(w)) {
    const applicant = w.applicants.find((a) => a.id === h.applicantId);
    const [first] = applicant && !activeSwapOf(applicant.id, w) ? swapsForHire(h, w) : [];
    if (applicant && first) return { applicant: { ...applicant, name: h.name }, ...first, status: null };
  }
  for (const applicant of w.applicants) {
    if (activeSwapOf(applicant.id, w) || applicant.waiting || applicant.outcome) continue;
    const m = matchApplicant(applicant, w);
    if (m.status === "자리 조정 필요") return { applicant, ...m.swaps[0], status: null };
  }
  return null;
}

export function BoardView() {
  const { workplace: w, role } = useDemo();
  const phone = usePhone();
  const [after, setAfter] = useState(false);
  const [picked, setPicked] = useState("");
  const [looking, setLooking] = useState("");
  const dept = w.departments.some((d) => d.id === picked) ? picked : undefined;
  const swap = nextSwap(w);
  const showAfter = after && swap !== null && !phone;
  const plan = swap ? planOf([{ applicantId: swap.applicant.id, staffId: swap.staff.id, from: swap.from, to: swap.to, toDept: swap.toDept }], w.hires) : {};
  const hired = Boolean(swap?.applicant.outcome);
  const seats = countSeats(w, showAfter ? plan : {}, dept);
  const byDept = w.departments.map((d) => ({ d, seats: countSeats(w, showAfter ? plan : {}, d.id) }));
  const gap = totalGap(seats);
  const line = buildTimeline(shiftsOf(w, dept));
  const { total, rest } = capacityOf(w);
  const need = dept ? seats.reduce((n, s) => n + s.need, 0) : total;
  const over = totalOver(seats);
  // 정원보다 많은 사람은 다른 빈자리를 채우지 않으므로 빼고 센다.
  const filled = seats.reduce((n, s) => n + s.filled, 0) - over;
  const leaving = w.staff.filter((p) => staffState(p, w.today) === "퇴사 예정" && (!dept || p.dept === dept)).length;
  const going = w.staff.filter((p) => { const t = plannedMove(p); return t && !p.lastDay && (!dept || p.dept === dept || t.to.dept === dept); }).length;
  const goal = swap ? placeName(w, swap.toDept ?? swap.staff.dept, swap.to) : "";
  const nameOf = (id: string) => shiftName(w.shifts, id);
  const matches = w.applicants.map((a) => statusOf(a, w));
  const coming = w.hires.filter((h) => !h.staffId && (!dept || h.dept === dept)).length;
  const tasks = Map.groupBy(tasksOf(w, role), (t) => t.group);

  const before = countSeats(w, {}, dept);
  const where = dept ? deptName(w.departments, dept) : "";
  const now = totalGap(before);
  const warning = rest !== 0 && (
    <p className="text-signal">{rest > 0 ? `총원에서 ${rest}명은 아직 부서에 나누지 않아 빈자리에 세지 않았습니다.` : `부서별 정원의 합이 총원보다 ${-rest}명 많습니다.`} <Link href="/settings" className="text-ink underline">설정에서 맞추기</Link></p>
  );
  const hours = !dept && w.shifts.some((s) => s.hours) ? `부서마다 시각이 다른 곳: ${w.shifts.flatMap((s) => Object.entries(s.hours ?? {}).map(([d, h]) => `${placeName(w, d, s.id)} ${formatHours(h)}`)).join(", ")}` : "";
  // 지금 모습과 미리보기는 번갈아 보인다. 둘 다 그려 자리를 잡아 두어야 누를 때 배치판이 밀리지 않는다.
  const nowHead = {
    title: now ? `지금 ${where && `${where} `}빈자리는 ${now}명입니다` : `지금은 ${where && `${where}에 `}빈자리가 없습니다`,
    children: <><p>
          정원 {need}명 중 {filled}명이 채워집니다. <span className="max-xl:whitespace-nowrap">퇴사 예정 {leaving}명</span>, <span className="max-xl:whitespace-nowrap">입사 예정 {coming}명{going > 0 ? "" : "을"}</span>{going > 0 && <>, <span className="max-xl:whitespace-nowrap">이동 예정 {going}명을</span></>} 반영한 평일 기준입니다.{over > 0 && ` 정원보다 많은 ${over}명은 따로 셌습니다.`}<br />점선 동그라미를 누르면 그 자리에 맞는 지원자가 나옵니다.</p><p>
          <Link href="/roster" className="mr-2 inline-block py-1 text-ink underline">근무표 보기</Link>{" "}
          <FindStaff className="mr-2 inline-block py-1 text-ink underline">근무자 찾기</FindStaff>{" "}
          <Link href="/postings" className="inline-block py-1 text-ink underline">공고 보기</Link>
        </p>{warning}</>,
  };
  const afterHead = swap && {
    title: `옮기면 빈자리가 ${now}명에서 ${totalGap(countSeats(w, plan, dept))}명으로 줄어듭니다`,
    children: (
      <p>
            {deptName(w.departments, swap.staff.dept)} {hoursOf(w, swap.staff.dept, [swap.from])}에서 일하는 {swap.staff.name} 님이 {swap.toDept && `${deptName(w.departments, swap.toDept)} `}{hoursOf(w, swap.toDept ?? swap.staff.dept, [swap.to])}로 옮기고 비는 자리에 {hired ? "합격한" : "지원자"} {swap.applicant.name} 님이 들어온 모습입니다.{" "}
            <strong className="font-semibold text-ink">미리보기입니다. 실제 배치는 바뀌지 않았습니다.</strong>
          </p>
    ),
  };
  /** 그 시간대에 이름표로 보일 사람. 옮기는 사람은 같은 key라 한 자리에서 다른 자리로 미끄러져 간다. */
  const tags = (id: string) => {
    if (!swap) return [];
    const leaves = id === swap.from && (!dept || dept === swap.staff.dept);
    const arrives = id === swap.to && (!dept || dept === (swap.toDept ?? swap.staff.dept));
    if (!showAfter) return leaves ? [{ key: "mover", text: `${swap.staff.name}, ${swap.toDept ? goal : nameOf(swap.to)} 희망` }] : [];
    return [...(arrives ? [{ key: "mover", text: `${swap.staff.name} 이동` }] : []), ...(leaves ? [{ key: "comer", text: `${swap.applicant.name} 입사` }] : [])];
  };

  const dialog = looking && <SeatDialog shift={looking} dept={dept} onClose={() => setLooking("")} />;
  if (phone) return (
    <>
      <BoardPhone title={nowHead.title} seats={seats} byDept={byDept} all={totalGap(countSeats(w))} dept={dept} filled={filled} need={need} hours={hours} warning={warning} onDept={setPicked} onLook={setLooking}
        swap={swap && <SwapCard swap={swap} from={placeName(w, swap.staff.dept, swap.from)} to={goal} />} />
      {dialog}
    </>
  );

  return (
    <>
      <PageTitle
        title={(showAfter && afterHead ? afterHead : nowHead).title}
        hold={(showAfter ? nowHead : afterHead) ?? undefined}
        actions={swap && (
          <Button tone="secondary" onClick={() => { setAfter(!showAfter); if (dept !== swap.staff.dept || swap.toDept) setPicked(""); }}>
            <span className="grid">
              {([[showAfter, Undo2, "미리보기 끝"], [!showAfter, Eye, `${swap.staff.name} 님 이동 미리보기`]] as const).map(([on, Icon, text]) => (
                <span key={text} className={`flex items-center justify-center gap-2 [grid-area:1/1] ${on ? "" : "invisible"}`}><Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={2.2} />{text}</span>
              ))}
            </span>
          </Button>
        )}
      >
        {(showAfter && afterHead ? afterHead : nowHead).children}
      </PageTitle>

      <ChoiceGroup
        label="부서 나누어 보기"
        picture={(l) => { const x = byDept.find((b) => `${b.d.name} ${totalGap(b.seats)}` === l); return x && deptPicture(x.d); }}
        options={[`전체 ${totalGap(countSeats(w, showAfter ? plan : {}))}`, ...byDept.map((x) => `${x.d.name} ${totalGap(x.seats)}`)]}
        value={[dept ? `${deptName(w.departments, dept)} ${gap}` : `전체 ${gap}`]}
        onPick={(l) => setPicked(byDept.find((x) => `${x.d.name} ${totalGap(x.seats)}` === l)?.d.id ?? "")}
      />
      <section aria-label={showAfter ? "옮긴 뒤 미리보기" : "시간대별 배치"} className={`-m-4 rounded-panel border-2 border-dashed p-4 transition-colors duration-300 ${showAfter ? "border-ink" : "border-transparent"}`}>
        <div aria-hidden className="hidden h-8 grid-cols-[56px_minmax(0,1fr)_132px] gap-x-5 text-note text-sub lg:grid">
          <span />
          <span className="relative">
            {line.ticks.map((t, i) => (
              <span
                key={t.left}
                className={`absolute whitespace-nowrap ${i === line.ticks.length - 1 ? "-translate-x-full" : ""}`}
                style={{ left: `${t.left}%` }}
              >
                {t.label}
              </span>
            ))}
          </span>
          <div><ColumnHead>채워짐 / 평일 정원</ColumnHead></div>
        </div>
        <ul>
          {seats.map(({ shift, need: quota, filled: have, gap: empty, over }, i) => {
            const people = tags(shift.id);
            // 전체를 볼 때는 어느 부서의 빈자리인지 글로 적는다. 이름표가 있으면 짧게 줄이되 줄은 남겨 시간이 위아래로 움직이지 않게 한다.
            const split = dept ? "" : byDept.flatMap((x) => { const at = x.seats.find((s) => s.shift.id === shift.id); const g = at?.gap; const o = at?.over; return [...(g ? [`${x.d.name} ${g}`] : []), ...(o ? [`${x.d.name} ${o}명 초과`] : [])]; }).join(", ");
            const twoLines = !dept && (empty + over + before[i].gap + before[i].over > 0);
            // 동그라미 수와 "+몇"을 더하면 늘 오른쪽 빈자리 수와 같다.
            const fits = people.length ? (people.length > 1 || people[0].text.length > 9 ? 1 : 3) : 4;
            const dots = empty <= fits ? empty : fits - 1;
            return (
              <li key={shift.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 border-t border-line py-3 lg:h-20 lg:grid-cols-[56px_minmax(0,1fr)_132px] lg:py-0">
                <strong className="truncate text-[24px] font-bold" title={shift.name}>{shift.name}</strong>
                <div className="relative order-3 col-span-2 lg:order-none lg:col-span-1 lg:self-stretch">
                  {line.ticks.map((t) => (
                    <span key={t.left} aria-hidden className="absolute inset-y-0 hidden w-px bg-line lg:block" style={{ left: `${t.left}%` }} />
                  ))}
                  <div
                    className="grow-x flex min-h-12 items-center justify-between gap-2 rounded-item bg-fill px-4 py-2 lg:absolute lg:inset-y-3 lg:left-(--left) lg:w-(--width) lg:py-0"
                    style={{ animationDelay: `${i * 0.08}s`, "--left": `${line.bars[i].left}%`, "--width": `${line.bars[i].width}%` } as React.CSSProperties}
                  >
                    <span className="flex min-w-0 flex-col overflow-hidden leading-[1.4]">
                      <span className="truncate text-label font-medium" title={hoursText(shift)}>{formatHours(shift)}{shift.hours && <span className="font-normal text-sub"> (일부 다름)</span>}</span>
                      {twoLines && <span className="truncate text-note text-sub" title={split}>{people.length ? (empty ? `빈자리 ${empty}` : over ? `${over}명 초과` : "채워짐") : split}</span>}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {people.map((p) => (
                        <motion.span
                          key={p.key}
                          {...(p.key === "mover" ? { layoutId: "board-mover", layout: "position" as const } : { initial: { opacity: 0, y: -12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.35 } })}
                          className="relative z-10 rounded-pill bg-ink px-3 py-1 text-note font-semibold whitespace-nowrap text-white"
                        >{p.text}</motion.span>
                      ))}
                      {/* 오른쪽 끝부터 센다. 한 자리가 채워지면 이름표가 놓이는 맨 왼쪽 동그라미만 사라지고 나머지는 제자리에 있다. */}
                      <button
                        type="button" disabled={!empty || showAfter} onClick={() => setLooking(shift.id)} aria-label={`${shift.name} 빈자리 ${empty}명, 맞는 지원자 보기`}
                        className={`press -mr-2 flex min-h-11 items-center gap-1 rounded-pill px-2 enabled:hover:bg-line ${empty ? "-ml-2" : "hidden"}`}
                      >
                        <AnimatePresence mode="popLayout">
                          {Array.from({ length: dots }, (_, n) => dots - 1 - n).map((n) => (
                            <motion.span
                              key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, opacity: 0, transition: { duration: 0.2, delay: 0.3 } }}
                              transition={{ type: "spring", stiffness: 380, damping: 20, delay: 0.35 + n * 0.07 }}
                              className="size-6 rounded-pill border-[1.5px] border-dashed border-signal bg-white lg:max-xl:not-first:-ml-4"
                            />
                          ))}
                        </AnimatePresence>
                        {empty > dots && <span className="text-note font-semibold text-signal">+{empty - dots}</span>}
                      </button>
                    </span>
                  </div>
                </div>
                <div className={`text-right leading-[1.4] ${CELLS.lg}`}>
                  <span className="text-figure font-bold"><Roll value={have} /></span>
                  <span className="text-sub"> / {quota}</span>
                  <div className={`text-note font-medium whitespace-nowrap ${empty ? "text-signal" : "text-sub"}`}>
                    {empty ? <>빈자리 <Roll value={empty} />명</> : over ? null : "빈자리 없음"}
                    {over > 0 && <span className="block text-signal">{over}명 초과</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {hours && <p className="pt-3 text-label text-sub">{hours}</p>}
      </section>

      {dialog}

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-3">
        {swap ? <SwapCard swap={swap} from={placeName(w, swap.staff.dept, swap.from)} to={goal} /> : (
          <section className="rounded-panel bg-fill p-7 max-sm:p-5">
            <h2 className="text-title font-bold">지금 결정할 자리 조정이 없습니다</h2>
          </section>
        )}
        <section>
          <SectionTitle icon={Users} className="pb-2">지원자 {w.applicants.length}명</SectionTitle>
          {PEOPLE_STATUSES.map((s) => {
            const count = matches.filter((m) => m === s).length;
            return count > 0 && <CountRow key={s} href={`/people?status=${encodeURIComponent(s)}`} label={s} count={count} />;
          })}
        </section>
        <section>
          <SectionTitle icon={ListTodo} className="pb-2">오늘 할 일</SectionTitle>
          {[...tasks].map(([group, list]) => <CountRow key={group} href={list.length === 1 ? list[0].href : "/today"} label={group} count={list.length} signal />)}
          {!tasks.size && <p className="text-sub">지금 챙길 일이 없습니다.</p>}
        </section>
      </div>
    </>
  );
}

function SwapCard({ swap, from, to }: { swap: NonNullable<ReturnType<typeof nextSwap>>; from: string; to: string }) {
  const { applicant, staff, status } = swap;
  const hired = Boolean(applicant.outcome);
  const [title, text, action] =
    status === "동의"
      ? [`${staff.name} 님이 ${to}로 옮기는 데 동의했습니다`, hired ? `옮기는 날을 정하면 ${applicant.name} 님과 자리가 맞습니다.` : `승인하면 ${applicant.name} 님을 ${from}에 맞출 수 있습니다.`, hired ? "날짜 정하기" : "승인하러 가기"]
      : status === "상담 원함"
        ? [`${staff.name} 님이 먼저 이야기하고 싶어 합니다`, "통화한 뒤 다시 물어보거나 다른 방법을 고를 수 있습니다.", "내용 보기"]
        : status === "묻는 중"
          ? [`${staff.name} 님의 답을 기다리고 있습니다`, `동의하면 ${applicant.name} 님이 ${from}에 들어갈 수 있습니다.`, "진행 상황 보기"]
          : hired ? [`${staff.name} 님이 ${to}로 옮기면 ${from}의 정원 초과가 풀립니다`, `${applicant.name} 님이 정원을 넘겨 합격했습니다. 누가 옮길지 정해 주세요.`, "자리 맞추기"]
          : [`${staff.name} 님이 ${to}로 옮기면 ${applicant.name} 님이 ${from}에 들어갈 수 있습니다`, `${staff.name} 님의 동의와 관리자 승인이 있어야 시작합니다.`, "내용 보기"];
  return (
    <section className="flex flex-col justify-between gap-4 rounded-panel bg-ink p-7 text-white max-sm:p-5">
      <div className="flex flex-col gap-2">
        <h2 className="text-title font-bold">{title}</h2>
        <p className="text-label text-on-ink-sub">{text}</p>
      </div>
      <div className="max-sm:*:w-full"><ButtonLink tone="inverse" icon={ArrowRight} href={`/match/${applicant.id}`}>{action}</ButtonLink></div>
    </section>
  );
}
