/** 고친 것이 있는지. 앞뒤 빈칸과 빈 값(없음, "", null)은 같은 것으로 본다. 값의 순서는 보지 않는다. */
export function changed(before: unknown, after: unknown): boolean {
  return flat(before) !== flat(after);
}
const flat = (v: unknown): string => {
  if (v === undefined || v === null) return "";
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) return `[${v.map(flat).join("\u0000")}]`;
  if (typeof v === "object") return `{${Object.entries(v).map(([k, x]) => [k, flat(x)]).filter(([, x]) => x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${k}:${x}`).join("\u0000")}}`;
  return String(v);
};
