import type { Applicant, PastRecord } from "./types";

export type ReadApplicant = { name: string; phone: string; note: string };

const PHONE = /01[016789][-.\s]?\d{3,4}[-.\s]?\d{0,4}(?:\.{2,})?/;

export const digits = (phone: string) => phone.replace(/\D/g, "");
export const isPhoneComplete = (phone: string) => /^01[016789]\d{7,8}$/.test(digits(phone));

export function formatPhone(phone: string): string {
  const d = digits(phone);
  return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : phone.trim();
}

/** 채용 기준으로 쓰지 않는 나이와 성별을 지운다. */
export function dropPersonal(text: string): string {
  return text
    .replace(/(만\s*)?\d{1,3}\s*세|(19|20)\d{2}\s*년\s*생|\d{2}\s*년생|(^|[\s,(/·|])(남성|여성|남자|여자|남|여)(?=$|[\s,)/·|])/g, "$3")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,/·|]+|[\s,/·|]+$/g, "");
}

/**
 * 복사해 붙인 글을 한 명씩 나눈다. 이름은 줄의 첫 한글 2~4글자,
 * 연락처는 같은 줄이나 다음 줄에서 찾는다. 연락처가 없는 줄은 앞사람의 설명으로 붙인다.
 */
export function parsePastedApplicants(text: string): ReadApplicant[] {
  const people: ReadApplicant[] = [];
  let open: ReadApplicant | null = null;
  const addNote = (p: ReadApplicant, note: string) => {
    const clean = dropPersonal(note);
    if (clean) p.note = p.note ? `${p.note}, ${clean}` : clean;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const phone = line.match(PHONE)?.[0] ?? "";
    const rest = line.replace(PHONE, " ").trim();
    const name = rest.match(/^([가-힣]{2,4})(?=\s{2,}|[\t,|/(]|$|\s)/)?.[1];
    // 연락처를 기다리는 사람이 있고 이 줄이 연락처로 시작하면 그 사람의 줄이다.
    if (open && !open.phone && phone && line.startsWith(phone)) {
      open.phone = formatPhone(phone);
      addNote(open, rest);
      open = null;
    } else if (name && (phone || !open)) {
      const person: ReadApplicant = { name, phone: phone && formatPhone(phone), note: "" };
      addNote(person, rest.slice(name.length));
      people.push(person);
      open = phone ? null : person;
    } else if (open) {
      addNote(open, line);
    }
  }
  return people.filter((p) => p.phone);
}

/** 엑셀 표에서 이름과 연락처 열을 찾는다. 열의 순서는 상관없다. */
export function parseApplicantRows(rows: unknown[][]): ReadApplicant[] {
  const text = (v: unknown) => (v == null ? "" : String(v).trim());
  const headAt = rows.findIndex((r) => r.some((c) => /이름|성명/.test(text(c))));
  if (headAt < 0) return [];
  const head = rows[headAt].map(text);
  const col = (re: RegExp) => head.findIndex((h) => re.test(h));
  const nameAt = col(/이름|성명/);
  const phoneAt = col(/연락처|전화|휴대폰|핸드폰/);
  const noteAt = head.flatMap((h, i) => (/경력|경험|메모|희망|소개/.test(h) ? [i] : []));
  return rows.slice(headAt + 1).flatMap((r) => {
    const name = text(r[nameAt]);
    if (!name) return [];
    const rawPhone = phoneAt < 0 ? "" : text(r[phoneAt]);
    // 엑셀이 숫자로 바꾸면서 맨 앞 0이 사라진 번호를 되살린다.
    const phone = /^1[016789]\d{7,8}$/.test(rawPhone) ? `0${rawPhone}` : rawPhone;
    const note = dropPersonal(noteAt.map((i) => text(r[i])).filter(Boolean).join(", "));
    return [{ name, phone: formatPhone(phone), note }];
  });
}

export type ImportIssue =
  | { kind: "번호 확인" }
  | { kind: "이미 있음" }
  | { kind: "지난 지원"; past: PastRecord; samePhone: boolean };

/** 관리자가 직접 봐야 할 점. 없으면 null */
export function checkImport(
  person: ReadApplicant,
  known: Pick<Applicant, "name" | "phone">[],
  past: PastRecord[],
): ImportIssue | null {
  if (!isPhoneComplete(person.phone)) return { kind: "번호 확인" };
  const phone = digits(person.phone);
  if (known.some((a) => digits(a.phone) === phone)) return { kind: "이미 있음" };
  const same = past.find((p) => digits(p.phone) === phone);
  if (same) return { kind: "지난 지원", past: same, samePhone: true };
  const namesake = past.find((p) => p.name === person.name);
  return namesake ? { kind: "지난 지원", past: namesake, samePhone: false } : null;
}
