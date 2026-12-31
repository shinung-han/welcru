"use client";

import { setInterviewTimes } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

const DAYS = ["월", "화", "수", "목", "금"];

/** 면접할 수 있는 시간표. 누르면 바로 저장하고, 아래 알림에서 되돌릴 수 있다. */
export function InterviewTimes() {
  const { interviewTimes: t } = useWorkplace();
  const open = t.times.length * DAYS.length - t.closed.length;
  return (
    <>
      <p className="text-sub">켜 둔 시간 안에서 면접을 제안하고, 지원자도 그 안에서 시간을 바꿉니다. 한 사람에 20분씩 잡습니다.</p>
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[520px] table-fixed text-center">
          <thead><tr className="border-b border-line text-note text-sub"><th scope="col" className="w-20 pb-2.5 text-left font-normal">시각</th>{DAYS.map((d) => <th key={d} scope="col" className="pb-2.5 font-normal">{d}</th>)}</tr></thead>
          <tbody>
            {t.times.map((at) => (
              <tr key={at} className="border-b border-line">
                <th scope="row" className="text-left font-semibold">{at}</th>
                {DAYS.map((d) => {
                  const key = `${d} ${at}`;
                  const on = !t.closed.includes(key);
                  return (
                    <td key={d} className="p-1">
                      <button type="button" aria-pressed={on} aria-label={`${d}요일 ${at}`} onClick={() => updateWorkplace(setInterviewTimes({ ...t, closed: on ? [...t.closed, key] : t.closed.filter((x) => x !== key) }), { kind: "지원자", text: `${d}요일 ${at} 면접 시간을 ${on ? "닫음" : "엶"}` })}
                        className={`press min-h-12 w-full rounded-item text-label font-semibold ${on ? "bg-ink text-white" : "bg-fill text-sub"}`}>{on ? "가능" : "쉼"}</button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="font-semibold">한 주에 {open}명까지 만날 수 있습니다.</p>
    </>
  );
}
