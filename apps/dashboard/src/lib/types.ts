export type Role = 'ADMIN' | 'RECRUITER' | 'HIRING_MANAGER' | 'INTERVIEWER' | 'LEADERSHIP';
export type Stage = 'NEW' | 'SCREENING' | 'INTERVIEW_1' | 'INTERVIEW_2' | 'OFFER' | 'HIRED' | 'REJECTED';

export const STAGES: Stage[] = ['NEW', 'SCREENING', 'INTERVIEW_1', 'INTERVIEW_2', 'OFFER', 'HIRED', 'REJECTED'];

export const STAGE_LABEL: Record<Stage, string> = {
  NEW: 'Mới nộp',
  SCREENING: 'Sàng lọc',
  INTERVIEW_1: 'Phỏng vấn V1',
  INTERVIEW_2: 'Phỏng vấn V2',
  OFFER: 'Offer',
  HIRED: 'Đã tuyển',
  REJECTED: 'Từ chối',
};

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  RECRUITER: 'Recruiter',
  HIRING_MANAGER: 'Hiring Manager',
  INTERVIEWER: 'Interviewer',
  LEADERSHIP: 'Leadership & C&B',
};

export const DEMO_ACCOUNTS: { role: Role; email: string; note: string }[] = [
  { role: 'ADMIN', email: 'admin@talentvision.vn', note: 'Toàn quyền, cấu hình, audit log' },
  { role: 'RECRUITER', email: 'recruiter@talentvision.vn', note: 'Vận hành pipeline, offer, lịch' },
  { role: 'HIRING_MANAGER', email: 'hm.tech@talentvision.vn', note: 'Duyệt đề xuất, đánh giá ứng viên' },
  { role: 'INTERVIEWER', email: 'interviewer@talentvision.vn', note: 'Phỏng vấn & nhập scorecard' },
  { role: 'LEADERSHIP', email: 'leader@talentvision.vn', note: 'Duyệt cấp 2, offer đặc biệt, báo cáo' },
];
export const DEMO_PASSWORD = 'Password123!';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface MasterItem {
  id: string;
  name: string;
  nameEn?: string | null;
  isActive?: boolean;
}

export interface Candidate {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  currentTitle?: string | null;
  skills?: string[];
  tags?: string[];
  marketingConsent?: boolean;
}

export interface Application {
  id: string;
  trackingCode?: string;
  stage: Stage;
  matchScore?: number | null;
  source?: string | null;
  stageEnteredAt?: string;
  createdAt?: string;
  updatedAt?: string;
  slaOverdue?: boolean;
  candidate: Candidate;
  job: {
    id: string;
    title: string;
    salaryMin?: number | null;
    salaryMax?: number | null;
    requisitionMaxSalary?: number | null;
  };
}

export interface ApplicationNote {
  id: string;
  content: string;
  authorId?: string;
  authorName: string;
  authorRole?: string;
  createdAt: string;
}

export interface ApplicationDetail extends Application {
  aiSummary?: {
    summary?: string;
    strengths?: string[];
    gaps?: string[];
    breakdown?: { mustHavePct?: number; experiencePct?: number; niceToHavePct?: number };
  } | null;
  history?: { fromStage?: Stage | null; toStage: Stage; changedBy?: string; note?: string | null; createdAt: string }[];
  notes?: ApplicationNote[];
  cvFileName?: string | null;
  cvUrl?: string | null;
  rejectionReason?: string | null;
}

export type ReqStatus = 'DRAFT' | 'PENDING_L1' | 'PENDING_L2' | 'APPROVED' | 'NEED_REVISION' | 'REJECTED';
export const REQ_STATUS_LABEL: Record<ReqStatus, string> = {
  DRAFT: 'Nháp',
  PENDING_L1: 'Chờ duyệt cấp 1',
  PENDING_L2: 'Chờ duyệt cấp 2',
  APPROVED: 'Đã duyệt',
  NEED_REVISION: 'Cần bổ sung',
  REJECTED: 'Từ chối',
};

export interface Requisition {
  id: string;
  code?: string;
  title: string;
  department?: string | { id: string; name: string } | null;
  departmentId?: string;
  locationId?: string | null;
  levelId?: string | null;
  employmentType?: 'ONSITE' | 'HYBRID' | 'REMOTE';
  status: ReqStatus;
  headcount: number;
  minSalary?: number | null;
  maxSalary?: number | null;
  reason?: string | null;
  targetDate?: string | null;
  createdBy?: string | { name: string } | null;
  approvalHistory?: { level?: number | string; action: string; by?: string; reason?: string | null; at?: string }[];
}

export type JobStatus = 'APPROVED' | 'DRAFT' | 'OPEN' | 'PAUSED' | 'CLOSED';
export interface JobItem {
  id: string;
  slug?: string;
  title: string;
  status: JobStatus;
  department?: string | { id: string; name: string } | null;
  location?: string | { id: string; name: string } | null;
  level?: string | { id: string; name: string } | null;
  employmentType?: 'ONSITE' | 'HYBRID' | 'REMOTE';
  requisitionId?: string;
  description?: string;
  requirements?: string;
  benefits?: string;
  expiredDate?: string | null;
  jdVersion?: number;
  criteria?: JdCriteria | null;
  applicationCount?: number;
  minSalary?: number | null;
  maxSalary?: number | null;
}
export interface JdCriteria {
  mustHave: { skill: string; weight: number }[];
  niceToHave: { skill: string; weight: number }[];
}

export interface Interview {
  id: string;
  applicationId: string;
  roundName: string;
  format: 'ONLINE' | 'OFFLINE';
  scheduledAt: string;
  durationMinutes: number;
  meetingLink?: string | null;
  location?: string | null;
  status: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED';
  candidateName?: string;
  jobTitle?: string;
  candidate?: { fullName: string };
  job?: { title: string };
  participants?: { id?: string; name: string }[];
  evaluationCount?: number;
}

export interface Evaluation {
  id: string;
  interviewerId?: string;
  interviewerName?: string;
  scores: Record<string, number>;
  totalScore?: number;
  strengths?: string;
  weaknesses?: string;
  recommendation?: 'RECOMMEND_HIRE' | 'HOLD' | 'REJECT';
  isLocked: boolean;
  submittedAt?: string | null;
}

export type OfferStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PENDING_SPECIAL_APPROVAL'
  | 'APPROVED'
  | 'SENT'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'EXPIRED';
export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  DRAFT: 'Nháp',
  PENDING_APPROVAL: 'Chờ duyệt',
  PENDING_SPECIAL_APPROVAL: 'Chờ duyệt đặc biệt',
  APPROVED: 'Đã duyệt',
  SENT: 'Đã gửi',
  ACCEPTED: 'Đã chấp nhận',
  DECLINED: 'Từ chối',
  EXPIRED: 'Hết hạn',
};
export interface Offer {
  id: string;
  applicationId?: string;
  version: number;
  status: OfferStatus;
  candidateName?: string;
  jobTitle?: string;
  baseSalary: number;
  allowance?: number;
  bonus?: number;
  probationMonths?: number;
  probationRate?: number;
  startDate?: string;
  expiresAt?: string;
  budgetExceeded?: boolean;
  budgetMax?: number;
  secretToken?: string;
  declineReason?: string | null;
  negotiationNote?: string | null;
  approvalHistory?: { action: string; by?: string; reason?: string | null; at?: string }[];
}

export interface Preboarding {
  id: string;
  secretToken?: string;
  candidateName?: string;
  jobTitle?: string;
  status: 'PENDING_DOCS' | 'DOCS_SUBMITTED' | 'VERIFIED' | 'SYNCED_HRMS' | 'SYNC_FAILED' | 'NO_SHOW';
  startDate?: string;
  identity?: { cccdNumber?: string; bankName?: string; bankAccount?: string; taxCode?: string };
  declared?: { fullName?: string; cccdNumber?: string; bankName?: string; bankAccount?: string; taxCode?: string };
  docs?: { type: string; fileName: string; url?: string }[];
  hrmsEmployeeId?: string | null;
  dlq?: { error?: string; retries?: number } | null;
  checklist?: { id: string; group: 'IT' | 'ADMIN' | 'HR'; label: string; done: boolean }[];
}
