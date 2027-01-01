import { FIELDS, totalOf, type Graded, type Summary } from "./grade";

export type Run = {
  at: string;
  reader: string;
  /** 지시문이 바뀌었는지 알아보는 짧은 표시 */
  prompt: string;
  whole: boolean;
  groups: Summary[];
  cost: number;
  calls: number;
  seconds: { average: number; slowest: number } | null;
};

const rate = (n: number, of: number) => (of ? `${n}/${of} (${Math.round((n / of) * 100)}%)` : "없음");
const items = (s: Summary) => (s.count - s.failed) * FIELDS.length;
export const dollars = (n: number) => `${n.toFixed(n < 0.1 ? 3 : 2)}달러`;

/** 사람이 읽는 결과. 마지막 채점용 답장은 점수만 적고 글은 보여 주지 않는다. */
export function reportText(run: Run, open: Graded[], past: Run[]): string {
  const out = [`# 답장 읽기 정확도 시험`, "", `- 잰 때: ${run.at}`, `- 읽은 방법: ${run.reader}`, `- 지시문 표시: ${run.prompt}`];
  if (run.calls) out.push(`- 쓴 금액: ${dollars(run.cost)} (한 건에 ${dollars(run.cost / run.calls)})`);
  if (run.seconds) out.push(`- 걸린 시간: 한 건에 평균 ${run.seconds.average.toFixed(1)}초, 가장 오래 ${run.seconds.slowest.toFixed(1)}초`);
  if (!run.whole) out.push("- 일부만 읽은 시험이라 다른 결과와 견주지 않습니다.");
  for (const s of run.groups) {
    const t = totalOf(s);
    out.push("", `## ${s.name} ${s.count}개`, "");
    if (s.failed) out.push(`- AI가 답하지 못함: ${s.failed}개 (아래 비율에서 뺐습니다)`);
    out.push(`- 맞힌 항목: ${rate(t.맞음, items(s))}`, `- 여섯 항목이 모두 맞은 답장: ${rate(s.exact, s.count - s.failed)}`, `- 틀린 값을 채움: ${t["잘못 채움"]}칸, 답이 있는데 비워 둠: ${t["비워 둠"]}칸`, `- 확인 필요로 둬야 할 칸을 비워 둠: ${rate(s.keptUnsure, s.unsure)}`);
    out.push("", "| 항목 | 맞음 | 틀린 값 | 비워 둠 |", "| --- | --- | --- | --- |", ...FIELDS.map((f) => `| ${f} | ${s.fields[f].맞음} | ${s.fields[f]["잘못 채움"]} | ${s.fields[f]["비워 둠"]} |`));
    out.push("", "| 답장 종류 | 모두 맞은 답장 |", "| --- | --- |", ...Object.entries(s.kinds).sort(([, a], [, b]) => a.exact / a.count - b.exact / b.count).map(([k, x]) => `| ${k} | ${x.exact}/${x.count} |`));
  }
  const wrong = open.filter((g) => g.marks?.some((m) => m.mark !== "맞음"));
  out.push("", "## 틀린 답장", "", "마지막 채점용 답장은 여기에 적지 않습니다.", "");
  if (!wrong.length) out.push("없습니다.");
  for (const { c, marks } of wrong) {
    out.push(`- ${c.id} (${c.dept}, ${c.kind}): ${c.text.replace(/\s*\n\s*/g, " / ")}`);
    for (const m of marks!) if (m.mark !== "맞음") out.push(`  - ${m.field}: 정답 ${m.want ?? "확인 필요"}, 읽은 값 ${m.got ?? "확인 필요"}`);
  }
  if (run.whole) {
    const rows = [...past.filter((p) => p.whole), run];
    out.push("", "## 지금까지의 결과", "", "| 잰 때 | 읽은 방법 | 지시문 | 연습용 | 마지막 채점용 | 금액 |", "| --- | --- | --- | --- | --- | --- |");
    const score = (r: Run, i: number) => { const s = r.groups[i]; return s ? rate(totalOf(s).맞음, items(s)) : ""; };
    out.push(...rows.map((r) => `| ${r.at} | ${r.reader} | ${r.prompt} | ${score(r, 0)} | ${score(r, 1)} | ${r.calls ? dollars(r.cost) : "0"} |`));
  }
  return `${out.join("\n")}\n`;
}
