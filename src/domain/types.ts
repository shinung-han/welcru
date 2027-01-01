import type { Template } from "./templates";

/** 바뀌지 않는 식별자. 화면에는 Shift.name을 보여 준다. */
export type ShiftId = string;

/** "2027-01-14" 형식. 글자 순서가 날짜 순서와 같아 그대로 비교한다. */
export type IsoDate = string;

export type DeptId = string;
/** 부서. 순서는 화면에 보이는 순서다. */
export type Department = { id: DeptId; name: string; /** 설정에서 고른 아이콘(DEPT_ICONS의 이름). 없으면 이름을 보고 정한다. */ icon?: string };
export type Need = { weekday: number; weekend: number };

/**
 * 시간대. 같은 이름("A")은 여러 부서가 함께 쓰고, 어느 부서가 쓰는지는 needs에 그 부서가 있는지로 정한다.
 * 부서마다 시각이 다르면 hours에 적는다. 화면에서는 shiftsOf로 그 부서의 시간대만 꺼내 쓴다.
 */
export type Shift = {
  id: ShiftId;
  name: string;
  start: string;
  end: string;
  /** 정원. 부서별 정원(needs)을 더한 값이다. 고칠 때는 withNeeds를 쓴다. */
  weekdayNeed: number;
  weekendNeed: number;
  needs?: Record<DeptId, Need>;
  /** start, end와 시각이 다른 부서만 적는다. */
  hours?: Record<DeptId, { start: string; end: string }>;
};

export type Place = { dept: DeptId; shift: ShiftId };
export const TRANSFER_WHYS = ["본인 요청", "회사 조치"] as const;
/** 부서나 시간대를 옮기는 이동 한 건 */
export type Transfer = {
  id: string;
  /** 새 자리에서 일하는 첫날 */
  on: IsoDate;
  from: Place;
  to: Place;
  /** 옮길 때의 이름. 뒤에 부서를 지우거나 이름을 바꿔도 이력은 그대로 읽힌다. */
  fromName: string;
  toName: string;
  why: (typeof TRANSFER_WHYS)[number];
  note: string;
  /** 이동일이 되어 명단에 반영했는지 */
  done: boolean;
};

export type Staff = {
  id: string;
  name: string;
  dept: DeptId;
  phone?: string;
  /** 입사일(발령일) */
  joinedOn?: IsoDate;
  /** 평일에 고정으로 일하는 시간대 */
  shift: ShiftId;
  weekend: "없음" | "격주" | "고정";
  /** 옮기고 싶은 자리. 본인이 말한 경우에만 적는다. 다른 부서를 원할 때만 dept가 있다. */
  wish?: { shift: ShiftId; dept?: DeptId; saidOn: IsoDate };
  transfers?: Transfer[];
  /** 마지막 근무일. 오늘이거나 앞날이면 퇴사 예정, 지났으면 퇴사한 직원이다. */
  lastDay?: IsoDate;
  /** 본인이 말한 퇴사 이유 */
  leftReason?: string;
};

/** 합격한 뒤 할 일. 교육 기간, 발령일, 발령 뒤 30일의 순서다. */
export const ONBOARDING_STEPS = [
  "위치 교육", "서류", "고객사 등록", "업무 교육", "사원증 발급", "결격사유 확인",
  "사원증 전달", "근로계약서 작성", "본사 등록", "교육비 신청", "7일째", "14일째", "30일째",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** 합격해서 입사를 준비하거나, 일을 시작한 지 얼마 안 된 사람 */
export type Hire = {
  id: string;
  name: string;
  dept: DeptId;
  shift: ShiftId;
  /** 교육 첫날. 없으면 발령일 바로 앞 5일을 교육으로 본다. */
  trainOn?: IsoDate;
  /** 교육 마지막 날. 없으면 첫날부터 평일 5일째 */
  trainEnd?: IsoDate;
  /** 발령일. 아직 정하지 않았으면 null */
  startsOn: IsoDate | null;
  applicantId?: string;
  /** 정원을 넘겨 함께 일하기로 정했다. 누가 옮길지 묻는 할 일에서 뺀다. */
  overOk?: boolean;
  /** 일을 시작하면 근무자 명단의 id가 붙고, 그때부터 빈자리는 근무자로 센다. */
  staffId?: string;
  /** 끝낸 일과 끝낸 날 */
  done: Partial<Record<OnboardingStep, IsoDate>>;
  /** 받은 서류 */
  papers: string[];
  talks: { step: OnboardingStep; on: IsoDate; plan: "계속" | "옮기고 싶음" | "그만두고 싶음"; note: string }[];
  left?: { lastDay: IsoDate; reason: string };
  /** 급여일이 지났는데 교육비를 못 받았다고 말한 기록. 해결되면 solvedOn이 붙는다. */
  unpaid?: { saidOn: IsoDate; note: string; solvedOn?: IsoDate };
};

/** 문자로 물은 근무 조건의 답. null은 답이 없거나 서로 달라 확인이 필요하다는 뜻이다. */
export type Answers = {
  shifts: ShiftId[];
  /** 고른 시간대 중 시작 시각까지 오기 어려운 것 */
  cannotReach: ShiftId[];
  weekend: "매주" | "격주" | "평일만" | null;
  canStartOn: IsoDate | null;
  experience: "1년 이상" | "1년 미만" | "처음" | null;
};

export type Applicant = {
  id: string;
  postingId: string;
  /** 지원한 부서. 정하지 않았으면 어느 부서든 맞춰 본다. */
  dept?: DeptId;
  name: string;
  phone: string;
  /** 지원서에서 가져온 한 줄 */
  note: string;
  /** 근무 조건을 아직 듣지 못했으면 null */
  answers: Answers | null;
  /** 연결된 지난 지원 기록 */
  pastId?: string;
  /** 자리가 날 때까지 기다리기로 한 사람 */
  waiting?: boolean;
  /** 이번에 자리가 없으면 정보를 보관해도 되는지 */
  keepConsent?: boolean;
  interview?: Interview;
  /** 면접 날을 미루고 싶다고 해서 다시 정해야 한다. from부터 할 일에 나온다. */
  later?: { from: IsoDate; wish: string; before?: string };
  review?: Review;
  /** 소장에게 올린 합격 의견. 정해지면 outcome으로 바뀐다. */
  request?: { shift: ShiftId; dept?: DeptId; trainOn?: IsoDate; startsOn: IsoDate | null; overOk?: boolean; reason: string; status: "확인 요청" | "다시 확인" };
  outcome?: Outcome;
  /** 통화, 면접, 결정이 쌓이는 기록. 최근 것이 앞에 온다. */
  trail?: Stamped[];
  /** 정보를 지웠다. 수를 세는 데 필요한 값만 남아 있다. */
  erased?: { confirmed: boolean };
};

/** "2027-01-14 10:05"처럼 적은 시각, 한 사람, 내용 */
export type Stamped = { at: string; who: string; text: string };

export type Interview = {
  on: IsoDate;
  at: string;
  reply: "보내기 전" | "기다림" | "참석";
  /** 바꾸기 전 일정("2027-01-18 11:00") */
  movedFrom?: string;
  /** 답이 없다고 적은 날 */
  silentOn?: IsoDate;
  /** 면접이 끝난 뒤에만 있다. */
  attended?: boolean;
};

export const REVIEW_ITEMS = ["고객 응대", "업무 이해", "근무 조건", "약속과 시간", "비슷한 경험"] as const;
export type ReviewItem = (typeof REVIEW_ITEMS)[number];
/** 점수와 이유는 면접관이 적는다. 묻지 못한 항목은 score가 null이다. */
export type Review = {
  memo: string;
  scores: Record<ReviewItem, { score: number | null; why: string }>;
  by: string;
  on: IsoDate;
};

export type Outcome = {
  result: "합격" | "보류" | "불합격" | "지원 취소" | "불참" | "입사 포기";
  reason: string;
  by: string;
  on: IsoDate;
  /** 보류한 사람을 다시 볼 날 */
  againOn?: IsoDate;
  /** 본인에게 결과를 알린 날 */
  notifiedOn?: IsoDate;
};

export type Message = {
  id: string;
  kind: "면접 시간 제안" | "면접 안내" | "답 부탁" | "조건 다시 묻기" | "결과 안내" | "통화 부탁" | "다른 시간대 묻기";
  applicantId: string;
  name: string;
  text: string;
  /** 관리자가 자기 휴대폰으로 보냈다고 표시한 시각. 아직이면 null */
  sentAt: string | null;
};

export type ReportRow = { id: string; name: string; need: number; now: number; coming: string[]; gap: number };
export type DeptRow = { id: string; name: string; need: number; filled: number; gap: number; where: string };
export type Funnel = { label: string; count: number; from: string }[];
type Named = { id: string; name: string };
/** 보고서에 적힌 숫자. 저장할 때 함께 남겨, 나중에 사람이나 정원이 바뀌어도 그때 숫자로 다시 본다. 합격하지 않은 지원자의 이름은 넣지 않는다. */
export type ReportFacts = {
  gap: number;
  need: number;
  /** 견준 지난 보고. 없으면 null */
  last: { gap: number; label: string } | null;
  causes: string[];
  points: { text: string; href: string }[];
  /** 소장의 결정을 기다리는 일의 수 */
  requests: number;
  funnel: Funnel;
  rows: ReportRow[];
  depts: DeptRow[];
  /** 다음 보고와 견줄 때 쓴다. */
  leaving: Named[];
  joining: Named[];
  moves: Named[];
};
/** facts가 없는 것은 글만 저장하던 때의 보고다. */
export type Report = { id: string; from: IsoDate; to: IsoDate; text: string; savedAt: string; facts?: ReportFacts };

/** 업무일지의 한 줄. base는 기록에서 만든 글이고 text와 다르면 사람이 고친 것이다. from은 그 줄이 나온 메모의 글이다. */
export type WorkRow = { id: string; section: string; text: string; base?: string; from?: string };
/** 하루의 업무일지. 저장한 뒤 기록이 바뀌어도 저장한 글은 그대로다. removed는 지운 기록 줄의 id, memo는 아직 정리하지 않은 메모다. */
export type WorkLog = { id: string; on: IsoDate; rows: WorkRow[]; removed: string[]; memo: string; savedAt: string };

/** AI가 채운 값 하나를 사람이 고친 것. said는 답장에서 그 항목에 해당하는 짧은 구절이며 이름과 번호는 가렸다. */
export type AiFix = { field: string; ai: string; person: string; said?: string };
/** AI가 읽은 답장 하나. 고친 것이 없어도 남겨 몇 건 중 몇 건을 고쳤는지 센다. */
export type AiRead = { id: string; on: IsoDate; applicantId?: string; fixes: AiFix[] };

/** 본인이 보관에 동의한 지난 지원 기록 */
export type PastRecord = {
  id: string;
  name: string;
  phone: string;
  appliedOn: IsoDate;
  result: Exclude<Outcome["result"], "합격">;
  reason: string;
  /** 이 날이 지나면 지운다. */
  keepUntil: IsoDate;
  shifts?: ShiftId[];
  dept?: DeptId;
};

export type PostingSeat = { shift: ShiftId; dept?: DeptId; count: number };
export type Posting = {
  id: string;
  name: string;
  /** 모집한 부서, 시간대, 인원 */
  seats: PostingSeat[];
  postedOn: IsoDate;
  closedOn?: IsoDate;
  /** 끝난 공고의 결과. 진행 중이면 지원자에서 센다. */
  result?: { applied: number; confirmed: number; hired: number };
};

/** 시간대 id, "쉼", 또는 읽지 못한 글자("E/N") */
export type RosterCell = { shift: ShiftId } | { off: true } | { unread: string };

export type Roster = {
  /** "2027-01" */
  month: string;
  /** 근무자 id별 1일부터 말일까지 */
  cells: Record<string, RosterCell[]>;
};

/** 근무자를 옮기고 지원자를 받는 한 건의 자리 조정 */
export type SwapCase = {
  id: string;
  applicantId: string;
  staffId: string;
  from: ShiftId;
  to: ShiftId;
  /** 부서까지 옮기는 경우에만 있다. */
  fromDept?: DeptId;
  toDept?: DeptId;
  /** 옮기는 날. 정하지 않으면 지원자의 발령일을 따라간다. */
  on?: IsoDate;
  status: "묻는 중" | "동의" | "상담 원함" | "거절" | "승인" | "완료";
};

export type Workplace = {
  name: string;
  /** 사업장 총원(평일). 정하지 않았으면 시간대별 정원을 더한 값이다. */
  capacity?: number;
  today: IsoDate;
  /** 이 날까지 시작할 수 있어야 이번 빈자리에 맞는다. */
  startBy: IsoDate;
  departments: Department[];
  /** 급여일. 교육비도 이날 급여와 함께 들어간다. */
  payday: number;
  shifts: Shift[];
  /** 퇴사한 직원도 함께 둔다. 지금 일하는 사람은 isWorking으로 거른다. */
  staff: Staff[];
  hires: Hire[];
  postings: Posting[];
  applicants: Applicant[];
  pastRecords: PastRecord[];
  roster: Roster;
  swaps: SwapCase[];
  /** 면접할 수 있는 시각. 매주 되풀이하는 기본과 날짜별로 다르게 정한 것 */
  interviewTimes: {
    times: string[];
    /** 매주 쉬는 칸. "토 10:00" */
    closed: string[];
    /** 그 날짜에만 다르게 정한 칸. "2027-01-23 10:00"이 true면 열고 false면 닫는다. */
    changes: Record<string, boolean>;
    minutes?: number;
    daysOff?: { on: IsoDate; why: string }[];
  };
  messages: Message[];
  /** 저장해 둔 문자 문구. 없으면 기본 문구만 쓴다. */
  templates?: Template[];
  reports: Report[];
  worklogs: WorkLog[];
  aiReads: AiRead[];
  log: LogEntry[];
};

export type LogKind = "결정" | "배치" | "지원자" | "문자" | "입사";
/** 바뀐 기록 하나의 전과 후. 되돌릴 때 쓴다. */
export type Patch = { list: string; id: string; index: number; before: unknown; after: unknown };
export type LogEntry = Stamped & {
  id: string;
  kind: LogKind;
  /** 되돌릴 수 없는 일이면 비어 있다. */
  patches: Patch[];
  undone?: boolean;
};
