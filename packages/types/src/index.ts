/**
 * @talentvision/types
 * Shared enums, RBAC constants, Kanban transition rules, Zod schemas and DTOs
 * for all 14 Use Cases (UC-CP-01..03, UC-ATS-01..11).
 *
 * Conventions:
 * - All enum-like values are `as const` string tuples (SQLite stores them as TEXT).
 * - Fields suffixed `Json` in the DB are serialized JSON strings; use `safeJsonParse`.
 * - Money is integer VND. Dates over the wire are ISO-8601 strings (stored UTC).
 */
import { z } from 'zod';

// ============================================================================
// 0. Generic helpers
// ============================================================================

export function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** Accepts arrays or comma-separated strings in query params (?departmentId=a,b or ?departmentId=a&departmentId=b). */
const csvArray = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    const arr = Array.isArray(v) ? v : v.split(',');
    const cleaned = arr.map((s) => s.trim()).filter(Boolean);
    return cleaned.length ? cleaned : undefined;
  });

const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', 'on', 'off'])])
  .transform((v) => v === true || v === 'true' || v === '1' || v === 'on');

export const PHONE_REGEX = /^(\+?\d{1,3}[\s.-]?)?(\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}$/;
export const isoDateString = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Ngày giờ không hợp lệ');

export const idParamSchema = z.object({ id: z.string().min(1) });
export type IdParam = z.infer<typeof idParamSchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Uniform API error envelope. */
export interface ApiErrorBody {
  error: {
    code: ErrorCode | string;
    message: string;
    details?: unknown;
    correlationId?: string;
  };
}

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'DUPLICATE_APPLICATION',
  'INVALID_STAGE_TRANSITION',
  'REJECTION_REASON_REQUIRED',
  'VERSION_CONFLICT',
  'REQUISITION_NOT_APPROVED',
  'SELF_APPROVAL_FORBIDDEN',
  'OFFER_NOT_APPROVED',
  'OFFER_EXPIRED',
  'SCORECARD_LOCKED',
  'INTERVIEW_CONFLICT',
  'OTP_INVALID',
  'OTP_LOCKED',
  'FILE_INVALID',
  'MASTER_DATA_IN_USE',
  'JOB_NOT_OPEN',
  'HRMS_SYNC_FAILED',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

// ============================================================================
// 1. Roles & RBAC (UC-ATS-01, BR-01)
// ============================================================================

export const ROLES = ['ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'LEADERSHIP'] as const;
export type Role = (typeof ROLES)[number];
export const roleSchema = z.enum(ROLES);

export const ROLE_LABELS: Record<Role, { vi: string; en: string }> = {
  ADMIN: { vi: 'Quản trị viên', en: 'Admin' },
  RECRUITER: { vi: 'Chuyên viên tuyển dụng', en: 'Recruiter' },
  HIRING_MANAGER: { vi: 'Trưởng bộ phận (HM)', en: 'Hiring Manager' },
  INTERVIEWER: { vi: 'Người phỏng vấn', en: 'Interviewer' },
  LEADERSHIP: { vi: 'Ban lãnh đạo & C&B', en: 'Leadership & C&B' },
};

export const PERMISSIONS = [
  'settings:manage', // users, RBAC, master data, SLA, templates, reset
  'audit:read',
  'pdpd:execute', // data deletion (AC-18)
  'cms:manage',
  'job:read',
  'job:manage',
  'multipost:manage',
  'requisition:create',
  'requisition:approve',
  'requisition:read',
  'application:read',
  'application:move',
  'application:read_ai',
  'interview:schedule',
  'interview:read',
  'scorecard:submit',
  'scorecard:unlock',
  'offer:manage',
  'offer:approve',
  'offer:read_salary',
  'preboarding:manage',
  'preboarding:decrypt',
  'talentpool:manage',
  'report:read',
  'report:read_salary',
  'report:export',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: PERMISSIONS,
  RECRUITER: [
    'cms:manage',
    'job:read',
    'job:manage',
    'multipost:manage',
    'requisition:read',
    'application:read',
    'application:move',
    'application:read_ai',
    'interview:schedule',
    'interview:read',
    'scorecard:unlock',
    'offer:manage',
    'offer:read_salary',
    'preboarding:manage',
    'talentpool:manage',
    'report:read',
    'report:export',
  ],
  HIRING_MANAGER: [
    'job:read',
    'job:manage',
    'requisition:create',
    'requisition:read',
    'application:read',
    'application:move',
    'application:read_ai',
    'interview:read',
    'scorecard:submit',
    'report:read',
  ],
  INTERVIEWER: ['interview:read', 'scorecard:submit', 'application:read'],
  LEADERSHIP: [
    'job:read',
    'requisition:read',
    'requisition:approve',
    'application:read',
    'offer:approve',
    'offer:read_salary',
    'preboarding:manage',
    'preboarding:decrypt',
    'report:read',
    'report:read_salary',
    'report:export',
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/** BR-01: HM data is scoped to own department; others see all (Interviewer: assigned only). */
export function isDepartmentScoped(role: Role): boolean {
  return role === 'HIRING_MANAGER';
}

// ============================================================================
// 2. Domain enums
// ============================================================================

export const APPLICATION_STAGES = ['NEW', 'SCREENING', 'INTERVIEW_1', 'INTERVIEW_2', 'OFFER', 'HIRED', 'REJECTED'] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];
export const applicationStageSchema = z.enum(APPLICATION_STAGES);

export const STAGE_LABELS: Record<ApplicationStage, { vi: string; en: string }> = {
  NEW: { vi: 'Mới nộp', en: 'New' },
  SCREENING: { vi: 'Sàng lọc', en: 'Screening' },
  INTERVIEW_1: { vi: 'Phỏng vấn vòng 1', en: 'Interview 1' },
  INTERVIEW_2: { vi: 'Phỏng vấn vòng 2', en: 'Interview 2' },
  OFFER: { vi: 'Offer', en: 'Offer' },
  HIRED: { vi: 'Đã tuyển', en: 'Hired' },
  REJECTED: { vi: 'Từ chối', en: 'Rejected' },
};

/** Ordered active pipeline (excludes REJECTED). */
export const PIPELINE_ORDER: readonly ApplicationStage[] = ['NEW', 'SCREENING', 'INTERVIEW_1', 'INTERVIEW_2', 'OFFER', 'HIRED'];

export const JOB_STATUSES = ['DRAFT', 'APPROVED', 'OPEN', 'PAUSED', 'CLOSED'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const jobStatusSchema = z.enum(JOB_STATUSES);

export const EMPLOYMENT_TYPES = ['ONSITE', 'HYBRID', 'REMOTE'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const employmentTypeSchema = z.enum(EMPLOYMENT_TYPES);
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, { vi: string; en: string }> = {
  ONSITE: { vi: 'Tại văn phòng', en: 'On-site' },
  HYBRID: { vi: 'Linh hoạt (Hybrid)', en: 'Hybrid' },
  REMOTE: { vi: 'Từ xa (Remote)', en: 'Remote' },
};

export const REQUISITION_STATUSES = ['DRAFT', 'PENDING_L1', 'PENDING_L2', 'APPROVED', 'NEED_REVISION', 'REJECTED'] as const;
export type RequisitionStatus = (typeof REQUISITION_STATUSES)[number];
export const requisitionStatusSchema = z.enum(REQUISITION_STATUSES);

export const REQUISITION_REASONS = ['EXPANSION', 'REPLACEMENT'] as const;
export type RequisitionReason = (typeof REQUISITION_REASONS)[number];
export const REQUISITION_REASON_LABELS: Record<RequisitionReason, string> = {
  EXPANSION: 'Mở rộng kinh doanh',
  REPLACEMENT: 'Thay thế nhân sự nghỉ việc',
};

export const APPROVAL_ACTIONS = ['SUBMIT', 'APPROVE', 'REQUEST_REVISION', 'REJECT'] as const;
export type ApprovalAction = (typeof APPROVAL_ACTIONS)[number];

export const INTERVIEW_FORMATS = ['ONLINE', 'OFFLINE'] as const;
export type InterviewFormat = (typeof INTERVIEW_FORMATS)[number];

export const INTERVIEW_STATUSES = ['SCHEDULED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const INTERVIEW_DURATIONS = [30, 45, 60] as const;

export const EVALUATION_STATUSES = ['PENDING', 'SUBMITTED'] as const;
export type EvaluationStatus = (typeof EVALUATION_STATUSES)[number];

export const RECOMMENDATIONS = ['RECOMMEND_HIRE', 'HOLD', 'REJECT'] as const;
export type Recommendation = (typeof RECOMMENDATIONS)[number];

export const SCORECARD_CRITERIA = [
  { key: 'expertise', vi: 'Kiến thức chuyên môn', en: 'Domain expertise' },
  { key: 'problem_solving', vi: 'Kỹ năng giải quyết vấn đề', en: 'Problem solving' },
  { key: 'communication', vi: 'Kỹ năng giao tiếp', en: 'Communication' },
  { key: 'culture_fit', vi: 'Độ phù hợp văn hóa', en: 'Culture fit' },
] as const;

export const OFFER_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'PENDING_SPECIAL_APPROVAL',
  'APPROVED',
  'SENT',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'REJECTED_BY_APPROVER',
  'SUPERSEDED',
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const PREBOARDING_STATUSES = [
  'PENDING_DOCS',
  'DOCS_SUBMITTED',
  'RESUBMIT_REQUESTED',
  'VERIFIED',
  'SYNCED_HRMS',
  'SYNC_FAILED',
  'NO_SHOW',
] as const;
export type PreboardingStatus = (typeof PREBOARDING_STATUSES)[number];

export const CHECKLIST_OWNERS = ['IT', 'ADMIN_OFFICE', 'HR'] as const;
export type ChecklistOwner = (typeof CHECKLIST_OWNERS)[number];

export const MULTIPOSTING_CHANNELS = ['CAREER_PORTAL', 'TOPCV', 'VIETNAMWORKS', 'LINKEDIN', 'FACEBOOK'] as const;
export type MultipostingChannel = (typeof MULTIPOSTING_CHANNELS)[number];
export const MULTIPOSTING_STATUSES = ['PUBLISHED', 'FAILED', 'UNPUBLISHED'] as const;
export type MultipostingStatus = (typeof MULTIPOSTING_STATUSES)[number];

/** Candidate source codes (CandidateSource.code). Immutable on Application (UC-ATS-04 BR). */
export const SOURCE_CODES = ['CAREER_PORTAL', 'TOPCV', 'VIETNAMWORKS', 'LINKEDIN', 'FACEBOOK', 'REFERRAL', 'TALENT_POOL', 'OTHER'] as const;
export type SourceCode = (typeof SOURCE_CODES)[number];

export const CV_PARSE_STATUSES = ['PENDING', 'PARSED', 'MANUAL_REVIEW'] as const;
export type CvParseStatus = (typeof CV_PARSE_STATUSES)[number];

export const REFERRAL_BONUS_STATUSES = ['NONE', 'PENDING', 'ELIGIBLE', 'PAID'] as const;
export type ReferralBonusStatus = (typeof REFERRAL_BONUS_STATUSES)[number];

export const EMPLOYEE_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const OTP_PURPOSES = ['APPLY', 'REFERRAL', 'TRACK'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const CAMPAIGN_STATUSES = ['DRAFT', 'SENT'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CMS_STATUSES = ['DRAFT', 'PUBLISHED'] as const;

export const DATA_REQUEST_TYPES = ['DELETE', 'EXPORT'] as const;
export const DATA_REQUEST_STATUSES = ['PENDING', 'VERIFIED', 'COMPLETED', 'REJECTED'] as const;

export const EMAIL_STATUSES = ['QUEUED', 'SENT', 'FAILED', 'SKIPPED'] as const;

export const AUDIT_ACTIONS = [
  'LOGIN',
  'LOGIN_FAILED',
  'VIEW',
  'CREATE',
  'UPDATE',
  'DELETE',
  'STATUS_CHANGE',
  'EXPORT',
  'APPROVE',
  'REJECT',
  'UNLOCK_SCORECARD',
  'DECRYPT_PII',
  'PDPD_DELETE',
  'PUBLISH',
  'SECURITY_ALERT',
  'SAMPLE_DATA_RESET',
  'HRMS_SYNC',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const EMAIL_TEMPLATE_KEYS = [
  'APPLICATION_RECEIVED',
  'INTERVIEW_INVITATION',
  'INTERVIEW_RESCHEDULED',
  'INTERVIEW_CANCELLED',
  'INTERVIEW_REMINDER',
  'REJECTION',
  'OFFER_LETTER',
  'OFFER_ACCEPTED',
  'PREBOARDING_WELCOME',
  'PREBOARDING_RESUBMIT',
  'REENGAGEMENT',
  'JOB_ALERT',
  'OTP_CODE',
  'ACCOUNT_ACTIVATION',
] as const;
export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number];

// ============================================================================
// 3. System config (UC-ATS-01 step 5-6)
// ============================================================================

export const SYSTEM_CONFIG_DEFAULTS = {
  SLA_NEW_DAYS: 3,
  SLA_SCREENING_DAYS: 3,
  SLA_INTERVIEW_DAYS: 5,
  SLA_OFFER_DAYS: 3,
  REQUISITION_APPROVAL_LEVELS: 2,
  OFFER_EXPIRY_BUSINESS_DAYS: 3,
  CONSENT_VERSION: 'v2.0',
  CV_MAX_SIZE_MB: 5,
  DATA_RETENTION_MONTHS: 24,
  EMPLOYEE_EMAIL_DOMAINS: ['talentvision.vn'],
  OTP_MAX_ATTEMPTS: 3,
  OTP_LOCK_MINUTES: 15,
  OTP_TTL_MINUTES: 10,
} as const;
export type SystemConfigKey = keyof typeof SYSTEM_CONFIG_DEFAULTS;

export const SYSTEM_CONFIG_DESCRIPTIONS: Record<SystemConfigKey, string> = {
  SLA_NEW_DAYS: 'Ngưỡng SLA (ngày làm việc) ở cột Mới nộp',
  SLA_SCREENING_DAYS: 'Ngưỡng SLA (ngày làm việc) ở cột Sàng lọc',
  SLA_INTERVIEW_DAYS: 'Ngưỡng SLA (ngày làm việc) ở các cột Phỏng vấn',
  SLA_OFFER_DAYS: 'Ngưỡng SLA (ngày làm việc) ở cột Offer',
  REQUISITION_APPROVAL_LEVELS: 'Số cấp phê duyệt đề xuất tuyển dụng',
  OFFER_EXPIRY_BUSINESS_DAYS: 'Hạn phản hồi Offer mặc định (ngày làm việc)',
  CONSENT_VERSION: 'Phiên bản điều khoản bảo vệ dữ liệu cá nhân hiện hành',
  CV_MAX_SIZE_MB: 'Dung lượng CV tối đa (MB)',
  DATA_RETENTION_MONTHS: 'Thời gian lưu trữ hồ sơ ứng viên (tháng)',
  EMPLOYEE_EMAIL_DOMAINS: 'Domain email nhân viên hợp lệ cho Referral',
  OTP_MAX_ATTEMPTS: 'Số lần nhập sai OTP tối đa',
  OTP_LOCK_MINUTES: 'Thời gian khóa xác thực sau khi nhập sai OTP (phút)',
  OTP_TTL_MINUTES: 'Thời gian hiệu lực mã OTP (phút)',
};

export interface SlaConfig {
  SLA_NEW_DAYS: number;
  SLA_SCREENING_DAYS: number;
  SLA_INTERVIEW_DAYS: number;
  SLA_OFFER_DAYS: number;
}

export function getSlaDays(stage: ApplicationStage, cfg: Partial<SlaConfig> = {}): number | null {
  const c = { ...SYSTEM_CONFIG_DEFAULTS, ...cfg };
  switch (stage) {
    case 'NEW':
      return c.SLA_NEW_DAYS;
    case 'SCREENING':
      return c.SLA_SCREENING_DAYS;
    case 'INTERVIEW_1':
    case 'INTERVIEW_2':
      return c.SLA_INTERVIEW_DAYS;
    case 'OFFER':
      return c.SLA_OFFER_DAYS;
    default:
      return null; // HIRED / REJECTED have no SLA
  }
}

function isWeekend(d: Date): boolean {
  const day = d.getUTCDay();
  return day === 0 || day === 6;
}

/** Number of full business days (Mon-Fri) elapsed between two instants. */
export function businessDaysBetween(from: Date, to: Date): number {
  if (to <= from) return 0;
  let count = 0;
  const cursor = new Date(from.getTime());
  while (true) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor > to) break;
    if (!isWeekend(cursor)) count++;
  }
  return count;
}

/** Add N business days (skips Sat/Sun). Holidays can be passed as YYYY-MM-DD strings. */
export function addBusinessDays(from: Date, days: number, holidays: readonly string[] = []): Date {
  const d = new Date(from.getTime());
  let added = 0;
  while (added < days) {
    d.setUTCDate(d.getUTCDate() + 1);
    const ymd = d.toISOString().slice(0, 10);
    if (!isWeekend(d) && !holidays.includes(ymd)) added++;
  }
  return d;
}

export function isSlaOverdue(stage: ApplicationStage, stageEnteredAt: Date | string, now: Date = new Date(), cfg: Partial<SlaConfig> = {}): boolean {
  const limit = getSlaDays(stage, cfg);
  if (limit === null) return false;
  return businessDaysBetween(new Date(stageEnteredAt), now) > limit;
}

// ============================================================================
// 4. Kanban stage transition rules (UC-ATS-06, BR-03, BR-09, AC-22)
// ============================================================================

export interface TransitionOptions {
  /** Number of interview rounds configured for the job (1 or 2). Default 2. */
  interviewRounds?: 1 | 2;
}

export interface TransitionResult {
  ok: boolean;
  code?: 'INVALID_STAGE_TRANSITION' | 'REJECTION_REASON_REQUIRED';
  message?: string;
  /** True when the move requires a rejection reason (BR-09). */
  requiresRejectionReason?: boolean;
}

export const TERMINAL_STAGES: readonly ApplicationStage[] = ['HIRED', 'REJECTED'];

/** Allowed target stages from each stage (default 2-round pipeline). */
export function allowedTransitions(from: ApplicationStage, opts: TransitionOptions = {}): ApplicationStage[] {
  const rounds = opts.interviewRounds ?? 2;
  switch (from) {
    case 'NEW':
      return ['SCREENING', 'REJECTED'];
    case 'SCREENING':
      return ['NEW', 'INTERVIEW_1', 'REJECTED'];
    case 'INTERVIEW_1':
      return rounds === 1 ? ['SCREENING', 'OFFER', 'REJECTED'] : ['SCREENING', 'INTERVIEW_2', 'REJECTED'];
    case 'INTERVIEW_2':
      return ['INTERVIEW_1', 'OFFER', 'REJECTED'];
    case 'OFFER':
      return ['HIRED', 'REJECTED'];
    case 'HIRED':
    case 'REJECTED':
      return [];
  }
}

/**
 * Validate a Kanban move. AI never calls this on its own (BR-03 Human-in-the-loop).
 * Rejecting requires `rejectionReasonId` (BR-09).
 */
export function validateStageTransition(
  from: ApplicationStage,
  to: ApplicationStage,
  opts: TransitionOptions & { rejectionReasonId?: string | null } = {},
): TransitionResult {
  if (from === to) return { ok: false, code: 'INVALID_STAGE_TRANSITION', message: 'Ứng viên đã ở vòng này.' };
  if (TERMINAL_STAGES.includes(from)) {
    return { ok: false, code: 'INVALID_STAGE_TRANSITION', message: `Không thể chuyển hồ sơ đã ở trạng thái "${STAGE_LABELS[from].vi}".` };
  }
  const allowed = allowedTransitions(from, opts);
  if (!allowed.includes(to)) {
    const message =
      to === 'OFFER' || to === 'HIRED'
        ? 'Vi phạm quy trình tuyển dụng: Ứng viên bắt buộc phải trải qua vòng Phỏng vấn trước khi có thể tạo Offer.'
        : `Vi phạm quy trình tuyển dụng: không thể chuyển từ "${STAGE_LABELS[from].vi}" sang "${STAGE_LABELS[to].vi}".`;
    return { ok: false, code: 'INVALID_STAGE_TRANSITION', message };
  }
  if (to === 'REJECTED' && !opts.rejectionReasonId) {
    return { ok: false, code: 'REJECTION_REASON_REQUIRED', requiresRejectionReason: true, message: 'Bắt buộc chọn lý do từ chối hợp lệ.' };
  }
  return { ok: true, requiresRejectionReason: to === 'REJECTED' };
}

/** Public 4-step status for candidates (never exposes AI scores / internal notes, BR-02). */
export const PUBLIC_STATUS_STEPS = ['RECEIVED', 'REVIEWING', 'INTERVIEWING', 'RESULT'] as const;
export type PublicStatusStep = (typeof PUBLIC_STATUS_STEPS)[number];
export const PUBLIC_STATUS_LABELS: Record<PublicStatusStep, { vi: string; en: string }> = {
  RECEIVED: { vi: 'Đã nhận hồ sơ', en: 'Application received' },
  REVIEWING: { vi: 'Đang xem xét', en: 'Under review' },
  INTERVIEWING: { vi: 'Phỏng vấn', en: 'Interviewing' },
  RESULT: { vi: 'Kết quả', en: 'Result' },
};

export function toPublicStatus(stage: ApplicationStage): { step: PublicStatusStep; stepIndex: number; outcome?: 'OFFER' | 'HIRED' | 'NOT_SELECTED' } {
  switch (stage) {
    case 'NEW':
      return { step: 'RECEIVED', stepIndex: 0 };
    case 'SCREENING':
      return { step: 'REVIEWING', stepIndex: 1 };
    case 'INTERVIEW_1':
    case 'INTERVIEW_2':
      return { step: 'INTERVIEWING', stepIndex: 2 };
    case 'OFFER':
      return { step: 'RESULT', stepIndex: 3, outcome: 'OFFER' };
    case 'HIRED':
      return { step: 'RESULT', stepIndex: 3, outcome: 'HIRED' };
    case 'REJECTED':
      return { step: 'RESULT', stepIndex: 3, outcome: 'NOT_SELECTED' };
  }
}

// ============================================================================
// 5. Auth
// ============================================================================

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  departmentId: string | null;
  departmentName?: string | null;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

/** JWT payload signed by the API. */
export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  departmentId: string | null;
}

export const DEMO_PASSWORD = 'Password123!';
export const DEMO_ACCOUNTS: ReadonlyArray<{ email: string; role: Role; name: string }> = [
  { email: 'admin@talentvision.vn', role: 'ADMIN', name: 'Nguyễn Quản Trị' },
  { email: 'recruiter@talentvision.vn', role: 'RECRUITER', name: 'Trần Thu Hà' },
  { email: 'hm.tech@talentvision.vn', role: 'HIRING_MANAGER', name: 'Lê Minh Tuấn' },
  { email: 'hm.biz@talentvision.vn', role: 'HIRING_MANAGER', name: 'Phạm Thị Lan' },
  { email: 'interviewer@talentvision.vn', role: 'INTERVIEWER', name: 'Võ Đức Anh' },
  { email: 'leader@talentvision.vn', role: 'LEADERSHIP', name: 'Đặng Quốc Bảo' },
];

// ============================================================================
// 6. UC-CP-01 — Public job listing & filters
// ============================================================================

export const publicJobsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  departmentId: csvArray,
  locationId: csvArray,
  levelId: csvArray,
  employmentType: csvArray.pipe(z.array(employmentTypeSchema).optional()),
  hot: booleanish.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type PublicJobsQuery = z.infer<typeof publicJobsQuerySchema>;

export interface RefItem {
  id: string;
  code: string;
  name: string;
  nameEn?: string | null;
}

export interface PublicJobCard {
  id: string;
  slug: string;
  title: string;
  department: RefItem;
  location: RefItem;
  level: RefItem;
  employmentType: EmploymentType;
  /** null => "Thoả thuận" */
  salaryMin: number | null;
  salaryMax: number | null;
  expiredDate: string;
  isHot: boolean;
  openedAt: string | null;
}

export interface ScreeningQuestion {
  id: string;
  question: string;
  type: 'TEXT' | 'NUMBER' | 'YES_NO' | 'CHOICE';
  required: boolean;
  options?: string[];
}

export interface PublicJobDetail extends PublicJobCard {
  description: string;
  requirements: string;
  benefits: string;
  screeningQuestions: ScreeningQuestion[];
  referralBonus: number | null;
  isAcceptingApplications: boolean;
  /** E1: 3 similar open jobs in same department when closed/expired */
  similarJobs?: PublicJobCard[];
}

export const jobAlertSubscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
  departmentId: z.string().optional().nullable(),
  keyword: z.string().trim().max(100).optional(),
});
export type JobAlertSubscribeInput = z.infer<typeof jobAlertSubscribeSchema>;

// ============================================================================
// 7. UC-CP-02 — Application submit & consent
// ============================================================================

export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const CV_ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const;
export const CV_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;
export const CV_ERROR_MESSAGE = 'Chỉ hỗ trợ tệp định dạng PDF, DOC, DOCX có dung lượng tối đa 5MB.';
export const CONSENT_REQUIRED_MESSAGE = 'Bạn bắt buộc phải đồng ý với chính sách xử lý dữ liệu cá nhân để nộp hồ sơ.';
export const CONSENT_TEXT_VI =
  'Tôi xác nhận đã đọc, hiểu rõ và đồng ý cho phép Doanh nghiệp thu thập và xử lý dữ liệu cá nhân của tôi phục vụ mục đích tuyển dụng theo Quy chế bảo mật dữ liệu (Nghị định 13/2023/NĐ-CP).';
export const MARKETING_CONSENT_TEXT_VI =
  'Tôi đồng ý cho phép Công ty lưu trữ hồ sơ và liên hệ với tôi khi có các cơ hội nghề nghiệp phù hợp trong tương lai.';

export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

export function isAllowedCvFile(fileName: string, sizeBytes: number): boolean {
  const lower = fileName.toLowerCase();
  return sizeBytes > 0 && sizeBytes <= CV_MAX_BYTES && CV_ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export const screeningAnswerSchema = z.object({
  questionId: z.string(),
  answer: z.union([z.string(), z.number(), z.boolean()]),
});
export type ScreeningAnswer = z.infer<typeof screeningAnswerSchema>;

export const otpRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
  purpose: z.enum(OTP_PURPOSES).default('APPLY'),
});
export type OtpRequestInput = z.infer<typeof otpRequestSchema>;

export const otpVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  purpose: z.enum(OTP_PURPOSES).default('APPLY'),
  otp: z.string().regex(/^\d{6}$/, 'Mã OTP gồm 6 chữ số'),
});
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

export interface OtpRequestResponse {
  sent: true;
  expiresInSeconds: number;
  /** Only present in dev/mock mode so demo flow is smooth. */
  devOtp?: string;
}

/**
 * Multipart text fields of POST /api/public/applications (the CV is the `cv` file part).
 * `screeningAnswers` arrives as a JSON string in multipart and is parsed here.
 */
export const applicationSubmitSchema = z.object({
  jobId: z.string().min(1),
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ tên').max(120),
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
  phone: z.string().trim().regex(PHONE_REGEX, 'Số điện thoại không hợp lệ'),
  linkedinUrl: z.string().trim().url('Link không hợp lệ').optional().or(z.literal('')).transform((v) => v || undefined),
  screeningAnswers: z
    .union([z.string(), z.array(screeningAnswerSchema)])
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v === '') return [] as ScreeningAnswer[];
      if (Array.isArray(v)) return v;
      try {
        return z.array(screeningAnswerSchema).parse(JSON.parse(v));
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Câu trả lời sàng lọc không hợp lệ' });
        return z.NEVER;
      }
    }),
  referralCode: z.string().trim().max(30).optional().or(z.literal('')).transform((v) => v || undefined),
  consentAgreed: booleanish.refine((v) => v === true, CONSENT_REQUIRED_MESSAGE),
  marketingConsent: booleanish.optional().default(false),
  otp: z.string().regex(/^\d{6}$/, 'Mã OTP gồm 6 chữ số'),
  utmSource: z.string().trim().max(50).optional(),
});
export type ApplicationSubmitInput = z.infer<typeof applicationSubmitSchema>;

export interface ApplicationSubmitResponse {
  trackingCode: string;
  trackingUrl: string;
  /** E4: invalid/self referral is downgraded silently with a soft warning */
  referralWarning?: string;
  message: string;
}

export const trackQuerySchema = z.object({
  code: z.string().trim().min(4),
  email: z.string().trim().toLowerCase().email(),
});
export type TrackQuery = z.infer<typeof trackQuerySchema>;

export interface TrackStatusResponse {
  trackingCode: string;
  jobTitle: string;
  appliedAt: string;
  status: ReturnType<typeof toPublicStatus>;
  expectedFeedbackDate: string | null;
  upcomingInterview?: { scheduledAt: string; format: InterviewFormat; meetingLink?: string | null; location?: string | null } | null;
}

// ============================================================================
// 8. UC-CP-03 — Referral link
// ============================================================================

export const referralRequestOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
});
export const referralVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z.string().regex(/^\d{6}$/, 'Mã OTP gồm 6 chữ số'),
  jobId: z.string().min(1),
});
export type ReferralVerifyInput = z.infer<typeof referralVerifySchema>;

export interface ReferralLinkResponse {
  employeeCode: string;
  employeeName: string;
  departmentName: string | null;
  jobId: string;
  url: string;
  referralBonus: number | null;
}

export interface ReferralInfoResponse {
  valid: boolean;
  employeeName?: string;
  departmentName?: string | null;
}

// ============================================================================
// 9. UC-ATS-01 — Admin: users, master data, configs, templates, audit, reset
// ============================================================================

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  role: roleSchema,
  departmentId: z.string().nullable().optional(),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = createUserSchema.partial().extend({ isActive: z.boolean().optional() });
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const MASTER_DATA_TYPES = ['departments', 'locations', 'levels', 'sources', 'rejection-reasons'] as const;
export type MasterDataType = (typeof MASTER_DATA_TYPES)[number];

export const masterDataSchema = z.object({
  code: z.string().trim().min(1).max(50).regex(/^[A-Z0-9_]+$/, 'Mã chỉ gồm chữ in hoa, số, gạch dưới'),
  name: z.string().trim().min(1).max(200),
  nameEn: z.string().trim().max(200).optional().nullable(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
export type MasterDataInput = z.infer<typeof masterDataSchema>;

export interface MasterDataItem extends RefItem {
  isActive: boolean;
  sortOrder: number;
}

export const systemConfigUpdateSchema = z.object({
  values: z.record(z.string(), z.union([z.number(), z.string(), z.boolean(), z.array(z.string())])),
});
export type SystemConfigUpdateInput = z.infer<typeof systemConfigUpdateSchema>;

export const emailTemplateUpdateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  subjectVi: z.string().trim().min(1),
  bodyVi: z.string().min(1),
  subjectEn: z.string().trim().min(1),
  bodyEn: z.string().min(1),
  isActive: z.boolean().optional(),
});
export type EmailTemplateUpdateInput = z.infer<typeof emailTemplateUpdateSchema>;

/** Replace `{var}` placeholders in a template. */
export function renderTemplate(tpl: string, vars: Record<string, string | number | null | undefined>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, key: string) => {
    const v = vars[key];
    return v === undefined || v === null ? m : String(v);
  });
}

export const auditLogQuerySchema = paginationQuerySchema.extend({
  actorId: z.string().optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  entityType: z.string().optional(),
  from: isoDateString.optional(),
  to: isoDateString.optional(),
});
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const resetSampleDataSchema = z.object({ password: z.string().min(1, 'Vui lòng nhập mật khẩu xác nhận') });

export const dataDeletionExecuteSchema = z.object({ requestId: z.string().min(1), confirm: z.literal(true) });

// ============================================================================
// 10. UC-ATS-02 — Career Portal CMS
// ============================================================================

export const cmsContentSchema = z.object({
  heroTitle: z.string().trim().min(1).max(200),
  heroSubtitle: z.string().trim().max(500).default(''),
  heroImageUrl: z.string().optional().nullable(),
  coreValues: z.array(z.object({ title: z.string(), description: z.string(), icon: z.string().optional() })).default([]),
  benefits: z.array(z.object({ title: z.string(), description: z.string(), icon: z.string().optional() })).default([]),
  lifePhotos: z.array(z.object({ url: z.string(), caption: z.string().optional() })).default([]),
  testimonials: z.array(z.object({ name: z.string(), role: z.string(), quote: z.string(), avatarUrl: z.string().optional() })).default([]),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
  contact: z.object({ email: z.string().optional(), phone: z.string().optional(), address: z.string().optional() }).default({}),
  events: z.array(z.object({ title: z.string(), date: z.string(), location: z.string().optional(), url: z.string().optional() })).default([]),
});
export type CmsContentInput = z.infer<typeof cmsContentSchema>;
export const cmsSaveSchema = z.object({ content: cmsContentSchema, publish: z.boolean().default(false) });

// ============================================================================
// 11. UC-ATS-03 — Jobs & JD
// ============================================================================

export const jobCriteriaSchema = z.object({
  mustHave: z.array(z.object({ skill: z.string().min(1), minYears: z.number().min(0).default(0), weight: z.number().min(0).max(100).default(10) })).default([]),
  niceToHave: z.array(z.object({ skill: z.string().min(1), weight: z.number().min(0).max(100).default(5) })).default([]),
  education: z.string().default(''),
  certifications: z.array(z.string()).default([]),
  minYearsExperience: z.number().min(0).default(0),
  weights: z
    .object({ mustHave: z.number().default(50), niceToHave: z.number().default(20), experience: z.number().default(20), education: z.number().default(10) })
    .default({ mustHave: 50, niceToHave: 20, experience: 20, education: 10 }),
});
export type JobCriteria = z.infer<typeof jobCriteriaSchema>;

export const screeningQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().trim().min(1),
  type: z.enum(['TEXT', 'NUMBER', 'YES_NO', 'CHOICE']),
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
});

export const hiringTeamMemberSchema = z.object({ userId: z.string(), role: z.enum(['HIRING_MANAGER', 'INTERVIEWER', 'RECRUITER']) });
export type HiringTeamMember = z.infer<typeof hiringTeamMemberSchema>;

export const jobUpsertSchema = z.object({
  requisitionId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  departmentId: z.string().min(1),
  locationId: z.string().min(1),
  levelId: z.string().min(1),
  employmentType: employmentTypeSchema,
  headcount: z.number().int().min(1).default(1),
  salaryMin: z.number().int().min(0).nullable().optional(),
  salaryMax: z.number().int().min(0).nullable().optional(),
  showSalary: z.boolean().default(true),
  description: z.string().default(''),
  requirements: z.string().default(''),
  benefits: z.string().default(''),
  expiredDate: isoDateString,
  interviewRounds: z.union([z.literal(1), z.literal(2)]).default(2),
  screeningQuestions: z.array(screeningQuestionSchema).default([]),
  hiringTeam: z.array(hiringTeamMemberSchema).default([]),
  referralBonus: z.number().int().min(0).nullable().optional(),
  isHot: z.boolean().default(false),
});
export type JobUpsertInput = z.infer<typeof jobUpsertSchema>;

export const jobStatusChangeSchema = z.object({ status: z.enum(['OPEN', 'PAUSED', 'CLOSED']) });
export const jobCriteriaConfirmSchema = z.object({ criteria: jobCriteriaSchema });
export const jdAnalyzeSchema = z.object({ text: z.string().optional() });

export interface JdAnalysisResult {
  criteria: JobCriteria;
  generatedBy: 'AI' | 'MOCK_AI';
  generatedAt: string;
}

// ============================================================================
// 12. UC-ATS-04 — Multiposting & sources
// ============================================================================

export const multipostSchema = z.object({
  channels: z.array(z.enum(MULTIPOSTING_CHANNELS)).min(1, 'Chọn ít nhất 1 kênh'),
});
export type MultipostInput = z.infer<typeof multipostSchema>;

export function buildUtmUrl(baseUrl: string, slug: string, channel: MultipostingChannel): string {
  const source = channel.toLowerCase();
  return `${baseUrl.replace(/\/$/, '')}/jobs/${slug}?utm_source=${source}&utm_medium=job_board&utm_campaign=${slug}`;
}

export interface ChannelStat {
  channel: MultipostingChannel | SourceCode;
  views: number;
  applications: number;
  passedScreening: number;
  passRate: number;
  estimatedCost: number;
  costPerApplication: number | null;
}

// ============================================================================
// 13. UC-ATS-05 — Requisitions
// ============================================================================

export const requisitionUpsertSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    departmentId: z.string().min(1),
    levelId: z.string().min(1),
    locationId: z.string().nullable().optional(),
    employmentType: employmentTypeSchema.default('ONSITE'),
    headcount: z.number().int().min(1, 'Số lượng phải > 0'),
    reason: z.enum(REQUISITION_REASONS),
    minSalary: z.number().int().min(0),
    maxSalary: z.number().int().min(0),
    targetDate: isoDateString,
    description: z.string().default(''),
    submit: z.boolean().default(false), // false => DRAFT (A1)
  })
  .refine((v) => v.maxSalary >= v.minSalary, { path: ['maxSalary'], message: 'Lương tối đa phải >= Lương tối thiểu' })
  .refine((v) => new Date(v.targetDate).getTime() > Date.now(), { path: ['targetDate'], message: 'Ngày cần nhân sự phải sau ngày hiện tại' });
export type RequisitionUpsertInput = z.infer<typeof requisitionUpsertSchema>;

export const requisitionDecisionSchema = z
  .object({
    action: z.enum(['APPROVE', 'REQUEST_REVISION', 'REJECT']),
    comment: z.string().trim().max(1000).optional(),
  })
  .refine((v) => v.action === 'APPROVE' || (v.comment && v.comment.length > 0), {
    path: ['comment'],
    message: 'Bắt buộc nhập lý do',
  });
export type RequisitionDecisionInput = z.infer<typeof requisitionDecisionSchema>;

export interface ApprovalHistoryEntry {
  level: number; // 0 = submit, 1 = L1, 2 = L2, 3 = special (offer)
  action: ApprovalAction;
  actorId: string;
  actorName: string;
  actorRole: Role;
  comment?: string | null;
  at: string;
}

// ============================================================================
// 14. UC-ATS-06 — Kanban & AI screening
// ============================================================================

export const moveApplicationSchema = z.object({
  toStage: applicationStageSchema,
  rejectionReasonId: z.string().optional().nullable(),
  rejectionNote: z.string().max(2000).optional(),
  sendEmail: z.boolean().default(true),
  /** Optimistic locking: Application.version the client last saw. */
  expectedVersion: z.number().int().optional(),
  note: z.string().max(2000).optional(),
});
export type MoveApplicationInput = z.infer<typeof moveApplicationSchema>;

export const bulkMoveApplicationsSchema = z.object({
  applicationIds: z.array(z.string()).min(1).max(200),
  toStage: applicationStageSchema,
  rejectionReasonId: z.string().optional().nullable(),
  rejectionNote: z.string().max(2000).optional(),
  sendEmail: z.boolean().default(true),
});
export type BulkMoveApplicationsInput = z.infer<typeof bulkMoveApplicationsSchema>;

export interface BulkMoveResult {
  succeeded: string[];
  failed: Array<{ applicationId: string; code: string; message: string }>;
}

export const applicationsQuerySchema = paginationQuerySchema.extend({
  jobId: z.string().optional(),
  stage: csvArray.pipe(z.array(applicationStageSchema).optional()),
  departmentId: z.string().optional(),
  q: z.string().optional(),
  slaOverdue: booleanish.optional(),
  source: z.string().optional(),
});
export type ApplicationsQuery = z.infer<typeof applicationsQuerySchema>;

export interface MatchScoreBreakdown {
  mustHave: number; // 0-100
  niceToHave: number;
  experience: number;
  education: number;
  total: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface AiSummary {
  label: '[AI Generated]';
  summary: string;
  strengths: string[];
  skillGaps: string[];
  breakdown: MatchScoreBreakdown;
  generatedAt: string;
}

export interface ParsedProfile {
  currentTitle?: string;
  yearsOfExperience?: number;
  skills: string[];
  education?: string;
  languages?: string[];
  summary?: string;
}

export interface KanbanCard {
  id: string;
  version: number;
  trackingCode: string;
  stage: ApplicationStage;
  stageEnteredAt: string;
  slaOverdue: boolean;
  candidate: { id: string; fullName: string; email: string; currentTitle: string | null };
  jobId: string;
  jobTitle: string;
  matchScore: number | null; // null => "[Điểm AI: Đang chờ...]"
  topSkills: string[];
  cvParseStatus: CvParseStatus;
  source: string;
  createdAt: string;
}

export interface StatusHistoryEntry {
  id: string;
  fromStage: ApplicationStage | null;
  toStage: ApplicationStage;
  changedBy: { id: string; name: string } | null;
  note: string | null;
  createdAt: string;
}

// ============================================================================
// 15. UC-ATS-07 — Interviews & scorecards
// ============================================================================

export interface InterviewParticipant {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

export interface AiInterviewQuestions {
  technical: string[];
  experience: string[];
  behavioral: string[];
  generatedAt: string;
}

export const interviewCreateSchema = z.object({
  applicationId: z.string().min(1),
  roundName: z.string().trim().min(1).max(100),
  roundStage: z.enum(['INTERVIEW_1', 'INTERVIEW_2']),
  format: z.enum(INTERVIEW_FORMATS),
  scheduledAt: isoDateString,
  durationMinutes: z.union([z.literal(30), z.literal(45), z.literal(60)]),
  meetingLink: z.string().url().optional().or(z.literal('')).transform((v) => v || undefined),
  location: z.string().trim().max(200).optional(),
  interviewerIds: z.array(z.string()).min(1, 'Chọn ít nhất 1 người phỏng vấn'),
  /** E1: proceed despite conflict warning */
  force: z.boolean().default(false),
});
export type InterviewCreateInput = z.infer<typeof interviewCreateSchema>;

export const interviewRescheduleSchema = z.object({
  scheduledAt: isoDateString,
  durationMinutes: z.union([z.literal(30), z.literal(45), z.literal(60)]).optional(),
  reason: z.string().trim().min(1, 'Bắt buộc nhập lý do'),
  force: z.boolean().default(false),
});
export const interviewCancelSchema = z.object({ reason: z.string().trim().min(1, 'Bắt buộc nhập lý do') });

export interface InterviewConflict {
  userId: string;
  name: string;
  interviewId: string;
  start: string;
  end: string;
  message: string;
}

export const scorecardSubmitSchema = z.object({
  scores: z
    .array(z.object({ criterion: z.string().min(1), score: z.number().int().min(1).max(5), comment: z.string().optional() }))
    .min(1),
  strengths: z.string().trim().min(1, 'Vui lòng nhập ưu điểm'),
  weaknesses: z.string().trim().min(1, 'Vui lòng nhập nhược điểm'),
  recommendation: z.enum(RECOMMENDATIONS),
});
export type ScorecardSubmitInput = z.infer<typeof scorecardSubmitSchema>;

export const scorecardUnlockSchema = z.object({ reason: z.string().trim().min(5, 'Bắt buộc nhập lý do mở khóa') });

export interface EvaluationSummary {
  interviewId: string;
  totalSubmitted: number;
  totalExpected: number;
  /** Hidden (null) until all panel members submit — independence rule. */
  averageScore: number | null;
  recommendations: Partial<Record<Recommendation, number>> | null;
}

// ============================================================================
// 16. UC-ATS-08 — Offers
// ============================================================================

export const offerCreateSchema = z.object({
  applicationId: z.string().min(1),
  templateKey: z.string().default('OFFER_LETTER'),
  baseSalary: z.number().int().min(0),
  allowance: z.number().int().min(0).default(0),
  bonus: z.number().int().min(0).default(0),
  probationMonths: z.number().int().min(0).max(6).default(2),
  probationRate: z.number().int().min(85).max(100).default(85),
  startDate: isoDateString,
  expiresAt: isoDateString.optional(),
  note: z.string().max(2000).optional(),
});
export type OfferCreateInput = z.infer<typeof offerCreateSchema>;

export const offerRevisionSchema = offerCreateSchema.omit({ applicationId: true }).partial();

export const offerDecisionSchema = z
  .object({ action: z.enum(['APPROVE', 'REJECT']), comment: z.string().trim().max(1000).optional() })
  .refine((v) => v.action === 'APPROVE' || !!v.comment, { path: ['comment'], message: 'Bắt buộc nhập lý do' });

export const offerRespondSchema = z
  .object({
    action: z.enum(['ACCEPT', 'DECLINE', 'NEGOTIATE']),
    commitment: z.boolean().optional(),
    reason: z.string().trim().max(2000).optional(),
  })
  .refine((v) => v.action !== 'ACCEPT' || v.commitment === true, { path: ['commitment'], message: 'Vui lòng tích chọn cam kết' })
  .refine((v) => v.action === 'ACCEPT' || !!v.reason, { path: ['reason'], message: 'Vui lòng nhập lý do' });
export type OfferRespondInput = z.infer<typeof offerRespondSchema>;

export interface PublicOfferView {
  candidateName: string;
  jobTitle: string;
  departmentName: string;
  version: number;
  baseSalary: number;
  allowance: number;
  bonus: number;
  probationMonths: number;
  probationRate: number;
  startDate: string;
  expiresAt: string;
  status: OfferStatus;
  canRespond: boolean;
}

// ============================================================================
// 17. UC-ATS-09 — Pre-boarding, onboarding, HRMS
// ============================================================================

export const preboardingSubmitSchema = z.object({
  idNumber: z.string().trim().regex(/^\d{9}(\d{3})?$/, 'Số CCCD/CMND không hợp lệ'),
  bankAccount: z.string().trim().regex(/^\d{6,20}$/, 'Số tài khoản không hợp lệ'),
  bankName: z.string().trim().min(2),
  taxCode: z.string().trim().regex(/^\d{10}(\d{3})?$/, 'Mã số thuế không hợp lệ'),
  address: z.string().trim().max(300).optional(),
});
export type PreboardingSubmitInput = z.infer<typeof preboardingSubmitSchema>;

export const PREBOARDING_DOC_TYPES = ['ID_FRONT', 'ID_BACK', 'DEGREE', 'CERTIFICATE', 'OTHER'] as const;
export type PreboardingDocType = (typeof PREBOARDING_DOC_TYPES)[number];

export interface PreboardingDoc {
  type: PreboardingDocType;
  fileName: string;
  filePath: string;
  uploadedAt: string;
  status: 'PENDING' | 'OK' | 'RESUBMIT';
  note?: string;
}

export interface PersonInfo {
  name: string;
  title: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  message?: string;
}

export interface ChecklistItem {
  id: string;
  owner: ChecklistOwner;
  title: string;
  done: boolean;
  doneAt?: string | null;
  dueDate?: string | null;
}

export const preboardingResubmitSchema = z.object({
  fields: z.array(z.string()).min(1),
  note: z.string().trim().min(1, 'Vui lòng nhập ghi chú'),
});
export const preboardingAssignSchema = z.object({
  manager: z.object({ name: z.string(), title: z.string(), email: z.string().email(), phone: z.string().optional(), message: z.string().optional() }).optional(),
  buddy: z.object({ name: z.string(), title: z.string(), email: z.string().email(), phone: z.string().optional(), avatarUrl: z.string().optional() }).optional(),
});
export const checklistUpdateSchema = z.object({ itemId: z.string(), done: z.boolean() });

// ============================================================================
// 18. UC-ATS-10 — Talent pool & CRM
// ============================================================================

export const talentPoolUpsertSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(1000).default(''),
  tags: z.array(z.string()).default([]),
});
export const talentPoolAddMembersSchema = z.object({
  candidateIds: z.array(z.string()).min(1),
  tags: z.array(z.string()).default([]),
  note: z.string().max(1000).optional(),
});
export const candidateTagsSchema = z.object({ tags: z.array(z.string().trim().min(1).max(50)).max(30) });

export const campaignCreateSchema = z.object({
  name: z.string().trim().min(2).max(200),
  poolId: z.string().min(1),
  jobId: z.string().nullable().optional(),
  subject: z.string().trim().min(1),
  body: z.string().min(1),
});
export type CampaignCreateInput = z.infer<typeof campaignCreateSchema>;

export interface CampaignSendResult {
  campaignId: string;
  sentCount: number;
  excludedCount: number; // marketing_consent = false or unsubscribed (AC-42)
}

export const unsubscribeSchema = z.object({ token: z.string().min(10) });

export interface TalentSuggestion {
  candidateId: string;
  fullName: string;
  currentTitle: string | null;
  matchScore: number;
  matchedSkills: string[];
  tags: string[];
}

// ============================================================================
// 19. UC-ATS-11 — Dashboard & reports
// ============================================================================

export const reportQuerySchema = z.object({
  from: isoDateString.optional(),
  to: isoDateString.optional(),
  departmentId: z.string().optional(),
  jobId: z.string().optional(),
  recruiterId: z.string().optional(),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;

export interface DashboardKpis {
  openJobs: number;
  newApplicationsThisMonth: number;
  newApplicationsLast7Days: number;
  inInterview: number;
  hiredCount: number;
  /** Days from requisition approval to offer acceptance (AC-40). */
  avgTimeToHireDays: number | null;
  offerAcceptanceRate: number | null;
}

export interface FunnelItem {
  stage: ApplicationStage;
  label: string;
  count: number;
  /** % of NEW (reached-or-passed counting) */
  conversionRate: number;
}

export interface SourceStat {
  source: string;
  label: string;
  applications: number;
  hired: number;
  conversionRate: number;
}

export interface RejectionReasonStat {
  reasonId: string;
  label: string;
  count: number;
}

export interface DailyApplicationsPoint {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface RecruiterDailyTasks {
  newCvToReview: number;
  interviewsToday: Array<{ id: string; candidateName: string; jobTitle: string; scheduledAt: string }>;
  slaOverdue: Array<{ applicationId: string; candidateName: string; jobTitle: string; stage: ApplicationStage; daysInStage: number }>;
  offersAwaitingResponse: number;
  pendingApprovals: number;
}
