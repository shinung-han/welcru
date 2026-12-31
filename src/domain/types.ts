/** 바뀌지 않는 식별자. 화면에는 Shift.name을 보여 준다. */
export type ShiftId = string;

/** "2027-01-14" 형식. 글자 순서가 날짜 순서와 같아 그대로 비교한다. */
export type IsoDate = string;

export type Shift = {
  id: ShiftId;
  name: string;
  start: string;
  end: string;
  /** 정원 */
  weekdayNeed: number;
  weekendNeed: number;
};

export type Staff = {
  id: string;
  name: string;
  /** 평일에 고정으로 일하는 시간대 */
  shift: ShiftId;
  weekend: "없음" | "격주" | "고정";
  /** 옮기고 싶은 시간대. 본인이 말한 경우에만 적는다. */
  wish?: { shift: ShiftId; saidOn: IsoDate };
  /** 마지막 근무일. 있으면 퇴사 예정이다. */
  lastDay?: IsoDate;
};

/** 입사일이 정해진 사람 */
export type Hire = {
  id: string;
  name: string;
  shift: ShiftId;
  startsOn: IsoDate;
};

/** 사전 질문 답. null은 답이 없거나 서로 달라 확인이 필요하다는 뜻이다. */
export type Answers = {
  shifts: ShiftId[];
  /** 고른 시간대 중 시작 시각까지 오기 어려운 것 */
  cannotReach: ShiftId[];
  weekend: "매주" | "격주" | "평일만" | null;
  canStartOn: IsoDate | null;
  experience: "1년 이상" | "1년 미만" | "처음";
};

export type Applicant = {
  id: string;
  postingId: string;
  name: string;
  phone: string;
  /** 지원서에서 가져온 한 줄 */
  note: string;
  /** 사전 질문에 아직 답하지 않았으면 null */
  answers: Answers | null;
  /** 연결된 지난 지원 기록 */
  pastId?: string;
  /** 자리가 날 때까지 기다리기로 한 사람 */
  waiting?: boolean;
  /** 이번에 자리가 없으면 정보를 보관해도 되는지 */
  keepConsent?: boolean;
};

/** 본인이 보관에 동의한 지난 지원 기록 */
export type PastRecord = {
  id: string;
  name: string;
  phone: string;
  appliedOn: IsoDate;
  result: "보류" | "불합격" | "지원 취소";
  reason: string;
};

export type Posting = {
  id: string;
  name: string;
  /** 모집한 시간대와 인원 */
  seats: { shift: ShiftId; count: number }[];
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
  status: "묻는 중" | "동의" | "상담 원함" | "거절" | "승인";
};

export type Workplace = {
  name: string;
  today: IsoDate;
  /** 이 날까지 시작할 수 있어야 이번 빈자리에 맞는다. */
  startBy: IsoDate;
  shifts: Shift[];
  staff: Staff[];
  hires: Hire[];
  postings: Posting[];
  applicants: Applicant[];
  pastRecords: PastRecord[];
  roster: Roster;
  swaps: SwapCase[];
};
