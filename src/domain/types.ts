export type ShiftId = "D" | "A" | "E" | "N";

/** "2027-01-14" 형식. 글자 순서가 날짜 순서와 같아 그대로 비교한다. */
export type IsoDate = string;

export type Shift = {
  id: ShiftId;
  start: string;
  end: string;
  /** 정원 */
  weekdayNeed: number;
  weekendNeed: number;
};

export type Staff = {
  id: string;
  name: string;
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
  name: string;
  phone: string;
  /** 사전 질문에 아직 답하지 않았으면 null */
  answers: Answers | null;
  /** 보관에 동의한 지난 지원 기록이 있는 사람 */
  appliedBefore: boolean;
};

export type Workplace = {
  name: string;
  today: IsoDate;
  /** 이 날까지 시작할 수 있어야 이번 빈자리에 맞는다. */
  startBy: IsoDate;
  shifts: Shift[];
  staff: Staff[];
  hires: Hire[];
  applicants: Applicant[];
};
