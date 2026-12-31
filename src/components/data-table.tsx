import type { ReactNode } from "react";

type Column<T> = { head: string; cell: (row: T) => ReactNode };
type Props<T> = { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string };

/** 가는 선으로만 나눈 표. 첫 열이 행의 제목이다. */
export function DataTable<T>({ caption, columns, rows, rowKey }: Props<T>) {
  const [first, ...rest] = columns;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-note text-sub">
            {columns.map((c) => (
              <th key={c.head} scope="col" className="pb-2.5 pr-3 font-normal">{c.head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-line last:border-b-0">
              <th scope="row" className="h-[58px] pr-3 font-semibold">{first.cell(row)}</th>
              {rest.map((c) => (
                <td key={c.head} className="h-[58px] pr-3">{c.cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
