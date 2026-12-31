/** 표를 엑셀 파일로 내려받는다. 필요할 때만 엑셀 도구를 불러온다. */
export async function downloadSheet(name: string, columns: string[], rows: (string | number)[][]) {
  const { default: write } = await import("write-excel-file/browser");
  const data = [
    columns.map((value) => ({ value, fontWeight: "bold" as const })),
    ...rows.map((r) => r.map((value) => (typeof value === "number" ? { value, type: Number } : { value, type: String }))),
  ];
  await write(data, { columns: columns.map(() => ({ width: 18 })) }).toFile(`${name}.xlsx`);
}
