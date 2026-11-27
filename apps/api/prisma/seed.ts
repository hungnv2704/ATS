/**
 * TalentVision ATS — Database Seed & 1-Click Sample Data Reset (NFR-L2)
 * Exports `resetSampleData(prisma)` for POST /api/admin/reset-sample-data
 * and runs directly via `npx.cmd tsx prisma/seed.ts`.
 */
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEMO_PASSWORD, SYSTEM_CONFIG_DEFAULTS, SYSTEM_CONFIG_DESCRIPTIONS } from '@talentvision/types';

const DEFAULT_HEX_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function getAesKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY || DEFAULT_HEX_KEY;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

/** AES-256-GCM encryption for Pre-boarding PII (BR-02: CCCD, bankAccount, taxCode). */
export function encryptIdentityData(payload: Record<string, unknown>): string {
  const key = getAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    alg: 'AES-256-GCM',
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  });
}

export function decryptIdentityData<T = Record<string, unknown>>(encryptedJson: string): T | null {
  if (!encryptedJson) return null;
  try {
    const parsed = JSON.parse(encryptedJson) as { iv?: string; tag?: string; ciphertext?: string };
    if (!parsed.iv || !parsed.tag || !parsed.ciphertext) {
      return parsed as unknown as T;
    }
    const key = getAesKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(parsed.ciphertext, 'hex')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}

function daysAgo(days: number, hoursOffset = 0): Date {
  return new Date(Date.now() - days * 86_400_000 - hoursOffset * 3_600_000);
}

function daysFromNow(days: number, hoursOffset = 0): Date {
  return new Date(Date.now() + days * 86_400_000 + hoursOffset * 3_600_000);
}

export interface ResetSampleDataResult {
  users: number;
  requisitions: number;
  jobs: number;
  candidates: number;
  applications: number;
  interviews: number;
  offers: number;
  preboardingRecords: number;
  talentPools: number;
}

export async function resetSampleData(prisma: PrismaClient): Promise<ResetSampleDataResult> {
  // 1. Clean all tables in dependency order
  await prisma.otpChallenge.deleteMany();
  await prisma.jobAlertSubscription.deleteMany();
  await prisma.referralLink.deleteMany();
  await prisma.multipostingRecord.deleteMany();
  await prisma.reengagementCampaign.deleteMany();
  await prisma.talentPoolMember.deleteMany();
  await prisma.talentPool.deleteMany();
  await prisma.preboardingRecord.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.interviewEvaluation.deleteMany();
  await prisma.interviewSchedule.deleteMany();
  await prisma.applicationStatusHistory.deleteMany();
  await prisma.application.deleteMany();
  await prisma.consentLog.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.job.deleteMany();
  await prisma.jobRequisition.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.emailTemplate.deleteMany();
  await prisma.systemConfig.deleteMany();
  await prisma.cmsContent.deleteMany();
  await prisma.user.deleteMany();
  await prisma.rejectionReason.deleteMany();
  await prisma.candidateSource.deleteMany();
  await prisma.jobLevel.deleteMany();
  await prisma.location.deleteMany();
  await prisma.department.deleteMany();

  // 2. Master Data: Departments, Locations, JobLevels, CandidateSources, RejectionReasons
  const departments = [
    { id: 'dept-tech', code: 'TECH', name: 'Kỹ thuật', nameEn: 'Engineering', sortOrder: 1 },
    { id: 'dept-product', code: 'PRODUCT', name: 'Sản phẩm', nameEn: 'Product', sortOrder: 2 },
    { id: 'dept-biz', code: 'BIZ', name: 'Kinh doanh', nameEn: 'Business', sortOrder: 3 },
    { id: 'dept-mkt', code: 'MARKETING', name: 'Marketing', nameEn: 'Marketing', sortOrder: 4 },
  ];
  for (const d of departments) {
    await prisma.department.create({ data: { ...d, isActive: true } });
  }

  const locations = [
    { id: 'loc-hn', code: 'HANOI', name: 'Hà Nội', nameEn: 'Hanoi', sortOrder: 1 },
    { id: 'loc-hcm', code: 'HCMC', name: 'TP.HCM', nameEn: 'Ho Chi Minh City', sortOrder: 2 },
    { id: 'loc-remote', code: 'REMOTE', name: 'Remote', nameEn: 'Remote', sortOrder: 3 },
  ];
  for (const l of locations) {
    await prisma.location.create({ data: { ...l, isActive: true } });
  }

  const levels = [
    { id: 'lvl-intern', code: 'INTERN', name: 'Thực tập sinh (Intern)', nameEn: 'Intern', sortOrder: 1 },
    { id: 'lvl-junior', code: 'JUNIOR', name: 'Junior', nameEn: 'Junior', sortOrder: 2 },
    { id: 'lvl-middle', code: 'MIDDLE', name: 'Middle', nameEn: 'Middle', sortOrder: 3 },
    { id: 'lvl-senior', code: 'SENIOR', name: 'Senior', nameEn: 'Senior', sortOrder: 4 },
    { id: 'lvl-lead', code: 'LEAD', name: 'Lead / Manager', nameEn: 'Lead / Manager', sortOrder: 5 },
  ];
  for (const lv of levels) {
    await prisma.jobLevel.create({ data: { ...lv, isActive: true } });
  }

  const sources = [
    { id: 'src-portal', code: 'CAREER_PORTAL', name: 'Career Portal', nameEn: 'Career Portal', sortOrder: 1 },
    { id: 'src-topcv', code: 'TOPCV', name: 'TopCV', nameEn: 'TopCV', sortOrder: 2 },
    { id: 'src-vnw', code: 'VIETNAMWORKS', name: 'VietnamWorks', nameEn: 'VietnamWorks', sortOrder: 3 },
    { id: 'src-linkedin', code: 'LINKEDIN', name: 'LinkedIn', nameEn: 'LinkedIn', sortOrder: 4 },
    { id: 'src-facebook', code: 'FACEBOOK', name: 'Facebook Jobs', nameEn: 'Facebook Jobs', sortOrder: 5 },
    { id: 'src-referral', code: 'REFERRAL', name: 'Giới thiệu nội bộ (Referral)', nameEn: 'Internal Referral', sortOrder: 6 },
    { id: 'src-pool', code: 'TALENT_POOL', name: 'Kho ứng viên (Talent Pool)', nameEn: 'Talent Pool', sortOrder: 7 },
  ];
  for (const s of sources) {
    await prisma.candidateSource.create({ data: { ...s, isActive: true } });
  }

  const rejectionReasons = [
    {
      id: 'rej-exp',
      code: 'LACK_EXPERIENCE',
      name: 'Kinh nghiệm thực tế chưa đáp ứng yêu cầu vị trí',
      nameEn: 'Insufficient practical experience for role requirements',
      sortOrder: 1,
    },
    {
      id: 'rej-tech',
      code: 'TECH_SKILL_GAP',
      name: 'Kỹ năng chuyên môn chưa đạt qua vòng phỏng vấn kỹ thuật',
      nameEn: 'Technical skills did not meet interview bar',
      sortOrder: 2,
    },
    {
      id: 'rej-salary',
      code: 'SALARY_OVER_BUDGET',
      name: 'Mức lương kỳ vọng vượt khung ngân sách phê duyệt',
      nameEn: 'Expected compensation exceeds approved budget',
      sortOrder: 3,
    },
    {
      id: 'rej-culture',
      code: 'CULTURE_FIT',
      name: 'Định hướng phát triển & văn hóa làm việc chưa phù hợp',
      nameEn: 'Career goals and culture fit not aligned',
      sortOrder: 4,
    },
    {
      id: 'rej-lang',
      code: 'FOREIGN_LANGUAGE',
      name: 'Không đáp ứng yêu cầu ngoại ngữ',
      nameEn: 'Foreign language proficiency requirement not met',
      sortOrder: 5,
    },
    {
      id: 'rej-withdraw',
      code: 'CANDIDATE_WITHDREW',
      name: 'Ứng viên chủ động rút hồ sơ / đã nhận offer khác',
      nameEn: 'Candidate withdrew or accepted another offer',
      sortOrder: 6,
    },
  ];
  for (const r of rejectionReasons) {
    await prisma.rejectionReason.create({ data: { ...r, isActive: true } });
  }

  // 3. 6 Users across 5 roles (password: Password123!)
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const users = [
    {
      id: 'user-admin',
      email: 'admin@talentvision.vn',
      name: 'Nguyễn Quản Trị',
      role: 'ADMIN',
      employeeCode: 'NV00001',
      title: 'HR & System Administrator',
      departmentId: null,
    },
    {
      id: 'user-recruiter',
      email: 'recruiter@talentvision.vn',
      name: 'Trần Thu Hà',
      role: 'RECRUITER',
      employeeCode: 'NV00002',
      title: 'Senior Talent Acquisition Specialist',
      departmentId: null,
    },
    {
      id: 'user-hm-tech',
      email: 'hm.tech@talentvision.vn',
      name: 'Lê Minh Tuấn',
      role: 'HIRING_MANAGER',
      employeeCode: 'NV00003',
      title: 'Engineering Director',
      departmentId: 'dept-tech',
    },
    {
      id: 'user-hm-biz',
      email: 'hm.biz@talentvision.vn',
      name: 'Phạm Thị Lan',
      role: 'HIRING_MANAGER',
      employeeCode: 'NV00004',
      title: 'Business & Product Operations Director',
      departmentId: 'dept-biz',
    },
    {
      id: 'user-interviewer',
      email: 'interviewer@talentvision.vn',
      name: 'Võ Đức Anh',
      role: 'INTERVIEWER',
      employeeCode: 'NV12345',
      title: 'Principal Software Architect',
      departmentId: 'dept-tech',
    },
    {
      id: 'user-leader',
      email: 'leader@talentvision.vn',
      name: 'Đặng Quốc Bảo',
      role: 'LEADERSHIP',
      employeeCode: 'NV00006',
      title: 'VP of People & C&B',
      departmentId: null,
    },
  ];
  for (const u of users) {
    await prisma.user.create({
      data: { ...u, passwordHash, isActive: true },
    });
  }

  // 4. SystemConfig (SLA thresholds & approval levels)
  for (const [key, val] of Object.entries(SYSTEM_CONFIG_DEFAULTS)) {
    const k = key as keyof typeof SYSTEM_CONFIG_DEFAULTS;
    await prisma.systemConfig.create({
      data: {
        key,
        valueJson: JSON.stringify(val),
        description: SYSTEM_CONFIG_DESCRIPTIONS[k],
        updatedById: 'user-admin',
      },
    });
  }
  const extraConfigs: Array<{ key: string; value: unknown; description: string }> = [
    { key: 'screeningSlaDays', value: 3, description: 'SLA sàng lọc CV (ngày làm việc)' },
    { key: 'interviewSlaDays', value: 5, description: 'SLA vòng phỏng vấn (ngày làm việc)' },
    { key: 'feedbackSlaHours', value: 24, description: 'SLA nộp Scorecard sau phỏng vấn (giờ)' },
    { key: 'offerExpiryDays', value: 3, description: 'Thời hạn hiệu lực Offer (ngày làm việc)' },
    { key: 'approvalLevels', value: 2, description: 'Số cấp phê duyệt đề xuất tuyển dụng' },
  ];
  for (const cfg of extraConfigs) {
    await prisma.systemConfig.create({
      data: {
        key: cfg.key,
        valueJson: JSON.stringify(cfg.value),
        description: cfg.description,
        updatedById: 'user-admin',
      },
    });
  }

  // 5. Bilingual Email Templates (VI/EN)
  const emailTemplates = [
    {
      id: 'tpl-app-received',
      key: 'APPLICATION_RECEIVED',
      name: 'Xác nhận tiếp nhận hồ sơ ứng tuyển',
      subjectVi: '[TalentVision] Xác nhận đã nhận hồ sơ ứng tuyển vị trí {job_title}',
      bodyVi:
        'Xin chào {candidate_name},\n\nCảm ơn bạn đã quan tâm và ứng tuyển vào vị trí {job_title} tại TalentVision.\nMã hồ sơ của bạn là: {tracking_code}.\nBạn có thể tra cứu tiến độ xử lý hồ sơ bất kỳ lúc nào tại: {tracking_link}\n\nTrân trọng,\nĐội ngũ Tuyển dụng TalentVision',
      subjectEn: '[TalentVision] Application received for {job_title}',
      bodyEn:
        'Dear {candidate_name},\n\nThank you for applying for the {job_title} position at TalentVision.\nYour tracking code is: {tracking_code}.\nTrack your application status anytime at: {tracking_link}\n\nWarm regards,\nTalentVision Talent Acquisition Team',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'tracking_code', 'tracking_link']),
    },
    {
      id: 'tpl-interview-invite',
      key: 'INTERVIEW_INVITATION',
      name: 'Thư mời tham dự phỏng vấn',
      subjectVi: '[TalentVision] Thư mời phỏng vấn vị trí {job_title} - {candidate_name}',
      bodyVi:
        'Xin chào {candidate_name},\n\nChúc mừng bạn đã vượt qua vòng sàng lọc hồ sơ cho vị trí {job_title}.\nChúng tôi trân trọng mời bạn tham dự buổi phỏng vấn:\n- Thời gian: {interview_time}\n- Hình thức / Địa điểm: {interview_location}\n- Link tham dự: {meeting_link}\n\nVui lòng phản hồi email này để xác nhận tham dự.\n\nTrân trọng,\nĐội ngũ Tuyển dụng TalentVision',
      subjectEn: '[TalentVision] Interview Invitation for {job_title} - {candidate_name}',
      bodyEn:
        'Dear {candidate_name},\n\nCongratulations on passing our initial screening for {job_title}.\nWe would like to invite you to an interview:\n- Time: {interview_time}\n- Format / Location: {interview_location}\n- Meeting link: {meeting_link}\n\nBest regards,\nTalentVision Talent Acquisition Team',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'interview_time', 'interview_location', 'meeting_link']),
    },
    {
      id: 'tpl-interview-reminder',
      key: 'INTERVIEW_REMINDER',
      name: 'Nhắc lịch phỏng vấn sắp diễn ra',
      subjectVi: '[TalentVision] Nhắc lịch phỏng vấn vị trí {job_title} vào {interview_time}',
      bodyVi:
        'Xin chào {candidate_name},\n\nĐây là thư nhắc tự động cho buổi phỏng vấn vị trí {job_title} diễn ra vào lúc {interview_time}.\nLink phòng họp trực tuyến: {meeting_link}\n\nChúc bạn có buổi trao đổi thật hiệu quả!\nĐội ngũ Tuyển dụng TalentVision',
      subjectEn: '[TalentVision] Reminder: Upcoming interview for {job_title} at {interview_time}',
      bodyEn:
        'Dear {candidate_name},\n\nThis is an automated reminder for your {job_title} interview scheduled at {interview_time}.\nMeeting link: {meeting_link}\n\nBest regards,\nTalentVision Talent Acquisition Team',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'interview_time', 'meeting_link']),
    },
    {
      id: 'tpl-rejection',
      key: 'REJECTION',
      name: 'Thư cảm ơn & thông báo kết quả chưa phù hợp',
      subjectVi: '[TalentVision] Thư cảm ơn và thông báo kết quả ứng tuyển vị trí {job_title}',
      bodyVi:
        'Xin chào {candidate_name},\n\nCảm ơn bạn đã dành thời gian ứng tuyển và trao đổi cùng TalentVision cho vị trí {job_title}.\nSau khi cân nhắc kỹ lưỡng, chúng tôi rất tiếc chưa thể đồng hành cùng bạn ở thời điểm hiện tại do {rejection_reason}.\nChúng tôi hy vọng sẽ có cơ hội hợp tác với bạn trong các vị trí phù hợp hơn sắp tới.\n\nChúc bạn nhiều sức khỏe và thành công!\nĐội ngũ Tuyển dụng TalentVision',
      subjectEn: '[TalentVision] Update on your application for {job_title}',
      bodyEn:
        'Dear {candidate_name},\n\nThank you for taking the time to apply and speak with us for the {job_title} role.\nAfter careful consideration, we regret to inform you that we will not be moving forward at this time ({rejection_reason}).\nWe wish you the very best in your career journey.\n\nSincerely,\nTalentVision Talent Acquisition Team',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'rejection_reason']),
    },
    {
      id: 'tpl-offer-letter',
      key: 'OFFER_LETTER',
      name: 'Thư mời nhận việc chính thức (Offer Letter)',
      subjectVi: '[TalentVision] Thư mời nhận việc chính thức vị trí {job_title} - {candidate_name}',
      bodyVi:
        'Xin chào {candidate_name},\n\nChúc mừng bạn đã xuất sắc vượt qua các vòng phỏng vấn tại TalentVision!\nChúng tôi trân trọng gửi tới bạn Thư mời nhận việc (Offer Letter) cho vị trí {job_title} với ngày bắt đầu dự kiến {start_date}.\n\nVui lòng xem chi tiết chế độ đãi ngộ và xác nhận phản hồi trực tuyến trước ngày {expires_at} tại đường dẫn bảo mật sau:\n{offer_link}\n\nChào mừng bạn gia nhập TalentVision!\nBan Nhân sự & Tuyển dụng',
      subjectEn: '[TalentVision] Official Offer Letter for {job_title} - {candidate_name}',
      bodyEn:
        'Dear {candidate_name},\n\nCongratulations on successfully completing the interview process at TalentVision!\nWe are delighted to extend an official Offer Letter for the {job_title} position starting on {start_date}.\n\nPlease review the full compensation package and respond online by {expires_at} via your secure link:\n{offer_link}\n\nWelcome aboard!\nTalentVision People & Culture Team',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'start_date', 'expires_at', 'offer_link']),
    },
    {
      id: 'tpl-preboarding',
      key: 'PREBOARDING_WELCOME',
      name: 'Hướng dẫn chuẩn bị nhận việc (Welcome Kit & Pre-boarding)',
      subjectVi: '[TalentVision] Chào mừng tân binh {candidate_name} - Hướng dẫn hoàn thiện hồ sơ Pre-boarding',
      bodyVi:
        'Xin chào {candidate_name},\n\nChào mừng bạn chính thức trở thành thành viên của TalentVision ở vị trí {job_title}!\nĐể chuẩn bị chu đáo cho ngày đầu làm việc ({start_date}), vui lòng truy cập cổng Pre-boarding bảo mật để xem thông tin Quản lý trực tiếp, Người đồng hành (Buddy) và tải lên hồ sơ cá nhân:\n{preboarding_link}\n\nHẹn gặp bạn tại văn phòng TalentVision!',
      subjectEn: '[TalentVision] Welcome {candidate_name} - Your Pre-boarding Portal & Welcome Kit',
      bodyEn:
        'Dear {candidate_name},\n\nWelcome to TalentVision as our new {job_title}!\nTo prepare for your first day ({start_date}), please visit your secure Pre-boarding portal to meet your Manager and Buddy and upload your onboarding documents:\n{preboarding_link}\n\nSee you soon!',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'start_date', 'preboarding_link']),
    },
    {
      id: 'tpl-reengagement',
      key: 'REENGAGEMENT',
      name: 'Chiến dịch tái gắn kết ứng viên tiềm năng (Talent Pool CRM)',
      subjectVi: '[TalentVision] Cơ hội nghề nghiệp mới phù hợp với bạn: {job_title}',
      bodyVi:
        'Xin chào {candidate_name},\n\nẤn tượng với hồ sơ của bạn trong kho nhân tài TalentVision, chúng tôi muốn chia sẻ cơ hội mới đang mở tuyển: {job_title}.\nXem chi tiết và ứng tuyển nhanh tại: {job_link}\n\n---\nNếu bạn không muốn nhận thông báo cơ hội việc làm tiếp theo, bạn có thể hủy đăng ký 1 chạm tại: {unsubscribe_link}',
      subjectEn: '[TalentVision] A new career opportunity tailored for you: {job_title}',
      bodyEn:
        'Hi {candidate_name},\n\nBased on your profile in our Talent Pool, we thought you would be a great fit for our new opening: {job_title}.\nLearn more at: {job_link}\n\n---\nTo opt out of future job updates, click here: {unsubscribe_link}',
      variablesJson: JSON.stringify(['candidate_name', 'job_title', 'job_link', 'unsubscribe_link']),
    },
  ];
  for (const t of emailTemplates) {
    await prisma.emailTemplate.create({ data: { ...t, isActive: true, version: 1 } });
  }

  // 6. 3 Approved Job Requisitions (UC-ATS-05, 2-level approval completed)
  const buildApprovalHistory = (submitterId: string, submitterName: string, createdDaysAgo: number) =>
    JSON.stringify([
      {
        level: 0,
        action: 'SUBMIT',
        actorId: submitterId,
        actorName: submitterName,
        actorRole: 'HIRING_MANAGER',
        by: submitterName,
        reason: 'Gửi đề xuất định biên nhân sự quý',
        comment: 'Gửi đề xuất định biên nhân sự quý',
        at: daysAgo(createdDaysAgo).toISOString(),
      },
      {
        level: 1,
        action: 'APPROVE',
        actorId: 'user-recruiter',
        actorName: 'Trần Thu Hà',
        actorRole: 'RECRUITER',
        by: 'Trần Thu Hà (HR Review L1)',
        reason: 'Đã đối soát định biên phòng ban, đạt yêu cầu chuyển duyệt C&B',
        comment: 'Đã đối soát định biên phòng ban, đạt yêu cầu chuyển duyệt C&B',
        at: daysAgo(createdDaysAgo - 1).toISOString(),
      },
      {
        level: 2,
        action: 'APPROVE',
        actorId: 'user-leader',
        actorName: 'Đặng Quốc Bảo',
        actorRole: 'LEADERSHIP',
        by: 'Đặng Quốc Bảo (VP of People & C&B)',
        reason: 'Phê duyệt khung ngân sách lương & chỉ tiêu tuyển dụng',
        comment: 'Phê duyệt khung ngân sách lương & chỉ tiêu tuyển dụng',
        at: daysAgo(createdDaysAgo - 2).toISOString(),
      },
    ]);

  const requisitions = [
    {
      id: 'req-backend',
      code: 'REQ-2026-001',
      title: 'Backend Developer (Node.js / TypeScript)',
      status: 'APPROVED',
      minSalary: 35_000_000,
      maxSalary: 50_000_000,
      headcount: 2,
      reason: 'EXPANSION',
      targetDate: daysFromNow(30),
      description: 'Mở rộng đội ngũ Core Platform xây dựng hệ thống SaaS HR-Tech và AI Matching Engine.',
      employmentType: 'HYBRID',
      departmentId: 'dept-tech',
      levelId: 'lvl-senior',
      locationId: 'loc-hn',
      createdById: 'user-hm-tech',
      approvalHistoryJson: buildApprovalHistory('user-hm-tech', 'Lê Minh Tuấn', 18),
      approvedAt: daysAgo(16),
      createdAt: daysAgo(18),
    },
    {
      id: 'req-ba',
      code: 'REQ-2026-002',
      title: 'Business Analyst (Product & Enterprise SaaS)',
      status: 'APPROVED',
      minSalary: 22_000_000,
      maxSalary: 32_000_000,
      headcount: 2,
      reason: 'EXPANSION',
      targetDate: daysFromNow(25),
      description: 'Bổ sung BA chuẩn hóa quy trình nghiệp vụ khách hàng doanh nghiệp và viết FRS/Use Case.',
      employmentType: 'ONSITE',
      departmentId: 'dept-biz',
      levelId: 'lvl-middle',
      locationId: 'loc-hcm',
      createdById: 'user-hm-biz',
      approvalHistoryJson: buildApprovalHistory('user-hm-biz', 'Phạm Thị Lan', 16),
      approvedAt: daysAgo(14),
      createdAt: daysAgo(16),
    },
    {
      id: 'req-designer',
      code: 'REQ-2026-003',
      title: 'Product Designer (UI/UX & Design System)',
      status: 'APPROVED',
      minSalary: 25_000_000,
      maxSalary: 38_000_000,
      headcount: 1,
      reason: 'REPLACEMENT',
      targetDate: daysFromNow(21),
      description: 'Tuyển Product Designer phụ trách trải nghiệm Career Portal và hệ thống Design System.',
      employmentType: 'REMOTE',
      departmentId: 'dept-product',
      levelId: 'lvl-middle',
      locationId: 'loc-remote',
      createdById: 'user-hm-tech',
      approvalHistoryJson: buildApprovalHistory('user-hm-tech', 'Lê Minh Tuấn', 15),
      approvedAt: daysAgo(13),
      createdAt: daysAgo(15),
    },
  ];
  for (const req of requisitions) {
    await prisma.jobRequisition.create({ data: req });
  }

  // 7. 3 Open Jobs (Backend Developer, Business Analyst, Product Designer)
  const jobs = [
    {
      id: 'job-backend',
      code: 'JOB-2026-001',
      slug: 'backend-developer',
      title: 'Backend Developer (Node.js / TypeScript)',
      departmentId: 'dept-tech',
      locationId: 'loc-hn',
      levelId: 'lvl-senior',
      employmentType: 'HYBRID',
      requisitionId: 'req-backend',
      status: 'OPEN',
      headcount: 2,
      salaryMin: 35_000_000,
      salaryMax: 50_000_000,
      showSalary: true,
      expiredDate: daysFromNow(30),
      openedAt: daysAgo(15),
      jdVersion: '1.2',
      interviewRounds: 2,
      referralBonus: 8_000_000,
      isHot: true,
      createdById: 'user-recruiter',
      description: [
        'Thiết kế và phát triển các dịch vụ Backend hiệu năng cao cho nền tảng TalentVision ATS & AI Matching.',
        'Xây dựng RESTful API chuẩn mực với Node.js, TypeScript, Fastify và cơ sở dữ liệu quan hệ (PostgreSQL / SQLite).',
        'Tối ưu hóa truy vấn dữ liệu, xử lý bất đồng bộ (Resume Parsing, Email Queue, HRMS Sync) và đảm bảo bảo mật dữ liệu cá nhân (PDPD).',
        'Phối hợp chặt chẽ cùng Product Manager, BA và Frontend Engineer trong mô hình Agile Scrum.',
      ].join('\n'),
      requirements: [
        'Từ 3+ năm kinh nghiệm phát triển Backend với Node.js và TypeScript trong môi trường Production.',
        'Nắm vững thiết kế cơ sở dữ liệu SQL (PostgreSQL/MySQL/SQLite), ORM (Prisma/Drizzle), indexing và transaction.',
        'Hiểu sâu về kiến trúc Modular Monolith / Microservices, REST API design, JWT/RBAC và bảo mật OWASP.',
        'Có kinh nghiệm với Docker, CI/CD, viết Unit/Integration Test; ưu tiên ứng viên từng làm sản phẩm SaaS hoặc tích hợp LLM/AI.',
      ].join('\n'),
      benefits: [
        'Thu nhập cạnh tranh 35.000.000 - 50.000.000 VNĐ/tháng + thưởng hiệu suất 2-4 tháng lương.',
        'Làm việc Hybrid linh hoạt (3 ngày tại văn phòng hạng A Hà Nội, 2 ngày Remote).',
        'Cấp MacBook Pro M3, màn hình 4K, gói bảo hiểm sức khỏe cao cấp cho bản thân và người thân.',
        'Ngân sách học tập & chứng chỉ quốc tế 15.000.000 VNĐ/năm.',
      ].join('\n'),
      criteriaJson: JSON.stringify({
        mustHave: [
          { skill: 'Node.js', minYears: 3, weight: 30 },
          { skill: 'TypeScript', minYears: 2, weight: 25 },
          { skill: 'PostgreSQL / SQL', minYears: 2, weight: 20 },
          { skill: 'REST API & Security', minYears: 2, weight: 15 },
        ],
        niceToHave: [
          { skill: 'Fastify / NestJS', weight: 10 },
          { skill: 'Prisma ORM', weight: 10 },
          { skill: 'Docker & CI/CD', weight: 10 },
          { skill: 'AI / LLM Integration', weight: 10 },
        ],
        education: 'Cử nhân Công nghệ thông tin / Khoa học máy tính hoặc tương đương',
        certifications: ['AWS Certified Developer (ưu tiên)'],
        minYearsExperience: 3,
        weights: { mustHave: 50, niceToHave: 20, experience: 20, education: 10 },
      }),
      screeningQuestionsJson: JSON.stringify([
        {
          id: 'sq-be-1',
          question: 'Bạn có bao nhiêu năm kinh nghiệm làm việc thực tế với Node.js & TypeScript?',
          type: 'NUMBER',
          required: true,
        },
        {
          id: 'sq-be-2',
          question: 'Mức lương Gross kỳ vọng hàng tháng của bạn là bao nhiêu (VNĐ)?',
          type: 'TEXT',
          required: true,
        },
      ]),
      hmsAssignedJson: JSON.stringify([
        { userId: 'user-hm-tech', role: 'HIRING_MANAGER' },
        { userId: 'user-interviewer', role: 'INTERVIEWER' },
      ]),
    },
    {
      id: 'job-ba',
      code: 'JOB-2026-002',
      slug: 'business-analyst',
      title: 'Business Analyst (Digital Product & Enterprise SaaS)',
      departmentId: 'dept-biz',
      locationId: 'loc-hcm',
      levelId: 'lvl-middle',
      employmentType: 'ONSITE',
      requisitionId: 'req-ba',
      status: 'OPEN',
      headcount: 2,
      salaryMin: 22_000_000,
      salaryMax: 32_000_000,
      showSalary: true,
      expiredDate: daysFromNow(25),
      openedAt: daysAgo(13),
      jdVersion: '1.0',
      interviewRounds: 2,
      referralBonus: 5_000_000,
      isHot: true,
      createdById: 'user-recruiter',
      description: [
        'Khảo sát, phân tích bài toán nghiệp vụ và biên soạn tài liệu BRD, FRS, Use Case Specifications chuẩn hóa.',
        'Thiết kế sơ đồ quy trình nghiệp vụ BPMN 2.0, UML (Use Case, Sequence, State Machine) và ERD khái niệm.',
        'Làm cầu nối giữa khách hàng doanh nghiệp, Product Owner và đội ngũ Engineering/QA để nghiệm thu từng lát cắt (Vertical Slice).',
        'Xây dựng ma trận truy vết yêu cầu (Traceability Matrix) và hỗ trợ kiểm thử nghiệm thu UAT.',
      ].join('\n'),
      requirements: [
        'Từ 2+ năm kinh nghiệm ở vị trí Business Analyst cho các hệ thống phần mềm doanh nghiệp (HRM, ATS, ERP, CRM, FinTech).',
        'Thành thạo mô hình hóa quy trình với BPMN, UML, vẽ Wireframe (Figma/Balsamiq) và viết User Story + Acceptance Criteria rõ ràng.',
        'Kỹ năng truy vấn SQL cơ bản để phân tích dữ liệu và hiểu biết về thiết kế RESTful API.',
        'Tư duy hệ thống sắc bén, giao tiếp mạch lạc bằng Tiếng Việt và đọc hiểu tài liệu Tiếng Anh tốt.',
      ].join('\n'),
      benefits: [
        'Mức lương 22.000.000 - 32.000.000 VNĐ/tháng + thưởng dự án và lương tháng 13, 14.',
        'Lộ trình thăng tiến rõ ràng lên Senior BA / Product Owner; được tài trợ thi chứng chỉ IIBA (ECBA/CCBA/CBAP).',
        'Môi trường sản phẩm bài bản, văn phòng trung tâm Quận 1, TP.HCM.',
        '15 ngày phép năm hưởng nguyên lương + bảo hiểm sức khỏe toàn diện.',
      ].join('\n'),
      criteriaJson: JSON.stringify({
        mustHave: [
          { skill: 'SRS / FRS & Use Case Specification', minYears: 2, weight: 30 },
          { skill: 'BPMN 2.0 & UML Modeling', minYears: 2, weight: 25 },
          { skill: 'SQL & Data Modeling', minYears: 1, weight: 20 },
          { skill: 'Stakeholder Management', minYears: 2, weight: 15 },
        ],
        niceToHave: [
          { skill: 'HR-Tech / ATS / ERP Domain', weight: 15 },
          { skill: 'Figma Wireframing', weight: 10 },
          { skill: 'API Specification (OpenAPI)', weight: 10 },
        ],
        education: 'Cử nhân Hệ thống thông tin quản lý (MIS), Kinh tế hoặc Công nghệ thông tin',
        certifications: ['IIBA ECBA / CCBA (ưu tiên)'],
        minYearsExperience: 2,
        weights: { mustHave: 50, niceToHave: 20, experience: 20, education: 10 },
      }),
      screeningQuestionsJson: JSON.stringify([
        {
          id: 'sq-ba-1',
          question: 'Bạn đã từng trực tiếp viết tài liệu FRS / Use Case cho dự án phần mềm quy mô bao nhiêu Use Cases?',
          type: 'TEXT',
          required: true,
        },
        {
          id: 'sq-ba-2',
          question: 'Bạn có thể bắt đầu nhận việc sau bao nhiêu ngày kể từ khi nhận Offer?',
          type: 'TEXT',
          required: true,
        },
      ]),
      hmsAssignedJson: JSON.stringify([
        { userId: 'user-hm-biz', role: 'HIRING_MANAGER' },
        { userId: 'user-interviewer', role: 'INTERVIEWER' },
      ]),
    },
    {
      id: 'job-designer',
      code: 'JOB-2026-003',
      slug: 'product-designer',
      title: 'Product Designer (UI/UX & Design System)',
      departmentId: 'dept-product',
      locationId: 'loc-remote',
      levelId: 'lvl-middle',
      employmentType: 'REMOTE',
      requisitionId: 'req-designer',
      status: 'OPEN',
      headcount: 1,
      salaryMin: 25_000_000,
      salaryMax: 38_000_000,
      showSalary: true,
      expiredDate: daysFromNow(21),
      openedAt: daysAgo(12),
      jdVersion: '1.0',
      interviewRounds: 2,
      referralBonus: 5_000_000,
      isHot: false,
      createdById: 'user-recruiter',
      description: [
        'Thiết kế trải nghiệm người dùng end-to-end cho Career Portal và ATS Dashboard (Dark/Light Mode).',
        'Xây dựng và duy trì hệ thống Design Tokens, Component Library trên Figma đồng bộ với React + Tailwind CSS.',
        'Thực hiện User Research, Usability Testing với HR/Recruiter và ứng viên để tối ưu tỷ lệ chuyển đổi nộp CV.',
        'Đảm bảo tiêu chuẩn Accessibility (WCAG 2.1 AA) và trải nghiệm mượt mà trên cả Desktop lẫn Mobile.',
      ].join('\n'),
      requirements: [
        'Từ 2-4 năm kinh nghiệm thiết kế UI/UX cho sản phẩm Web App / SaaS B2B hoặc B2C.',
        'Làm chủ Figma (Auto Layout, Variables, Design Tokens, Interactive Prototyping).',
        'Tư duy thiết kế hướng dữ liệu (Data-informed Design), am hiểu Typography, Grid và Micro-interactions.',
        'Có Portfolio thể hiện rõ quy trình giải quyết vấn đề từ Research đến High-fidelity UI.',
      ].join('\n'),
      benefits: [
        'Lương Gross 25.000.000 - 38.000.000 VNĐ/tháng + trợ cấp thiết bị làm việc từ xa.',
        'Làm việc 100% Remote từ bất kỳ đâu tại Việt Nam, giờ giấc linh hoạt theo kết quả.',
        'Tài khoản Figma Enterprise, bản quyền font và ngân sách mua sắm công cụ thiết kế.',
        'Company Trip 2 lần/năm cùng toàn bộ đội ngũ sản phẩm.',
      ].join('\n'),
      criteriaJson: JSON.stringify({
        mustHave: [
          { skill: 'Figma & Design Systems', minYears: 2, weight: 35 },
          { skill: 'SaaS / Dashboard UX Design', minYears: 2, weight: 30 },
          { skill: 'User Research & Prototyping', minYears: 2, weight: 20 },
        ],
        niceToHave: [
          { skill: 'HTML / CSS / Tailwind basics', weight: 10 },
          { skill: 'WCAG 2.1 Accessibility', weight: 10 },
        ],
        education: 'Cử nhân Thiết kế đồ họa / Mỹ thuật công nghiệp / HCI hoặc Portfolio tương đương',
        certifications: [],
        minYearsExperience: 2,
        weights: { mustHave: 50, niceToHave: 20, experience: 20, education: 10 },
      }),
      screeningQuestionsJson: JSON.stringify([
        {
          id: 'sq-pd-1',
          question: 'Vui lòng đính kèm link Portfolio / Figma Showcase tiêu biểu nhất của bạn:',
          type: 'TEXT',
          required: true,
        },
      ]),
      hmsAssignedJson: JSON.stringify([
        { userId: 'user-hm-tech', role: 'HIRING_MANAGER' },
        { userId: 'user-interviewer', role: 'INTERVIEWER' },
      ]),
    },
  ];
  for (const job of jobs) {
    await prisma.job.create({ data: job });
  }

  // 8. Multiposting records (UC-ATS-04) + Referral links (UC-CP-03)
  const multipostSeed = [
    { jobId: 'job-backend', channel: 'CAREER_PORTAL', status: 'PUBLISHED', viewsCount: 640, estimatedCost: 0 },
    { jobId: 'job-backend', channel: 'TOPCV', status: 'PUBLISHED', viewsCount: 420, estimatedCost: 3_500_000 },
    { jobId: 'job-backend', channel: 'LINKEDIN', status: 'PUBLISHED', viewsCount: 510, estimatedCost: 4_200_000 },
    { jobId: 'job-backend', channel: 'VIETNAMWORKS', status: 'PUBLISHED', viewsCount: 285, estimatedCost: 3_800_000 },
    {
      jobId: 'job-backend',
      channel: 'FACEBOOK',
      status: 'FAILED',
      viewsCount: 0,
      estimatedCost: 0,
      errorMessage: 'Token kết nối Facebook Graph API hết hạn (Error 190). Vui lòng thử đăng lại.',
    },
    { jobId: 'job-ba', channel: 'CAREER_PORTAL', status: 'PUBLISHED', viewsCount: 480, estimatedCost: 0 },
    { jobId: 'job-ba', channel: 'TOPCV', status: 'PUBLISHED', viewsCount: 390, estimatedCost: 3_000_000 },
    { jobId: 'job-ba', channel: 'LINKEDIN', status: 'PUBLISHED', viewsCount: 310, estimatedCost: 3_500_000 },
    {
      jobId: 'job-ba',
      channel: 'VIETNAMWORKS',
      status: 'FAILED',
      viewsCount: 0,
      estimatedCost: 0,
      errorMessage: 'Quá thời gian phản hồi từ cổng đối tác VietnamWorks (Gateway Timeout 504).',
    },
    { jobId: 'job-designer', channel: 'CAREER_PORTAL', status: 'PUBLISHED', viewsCount: 360, estimatedCost: 0 },
    { jobId: 'job-designer', channel: 'LINKEDIN', status: 'PUBLISHED', viewsCount: 295, estimatedCost: 2_800_000 },
  ];
  for (const mp of multipostSeed) {
    const slug = mp.jobId === 'job-backend' ? 'backend-developer' : mp.jobId === 'job-ba' ? 'business-analyst' : 'product-designer';
    await prisma.multipostingRecord.create({
      data: {
        jobId: mp.jobId,
        channel: mp.channel,
        status: mp.status,
        utmSource: mp.channel.toLowerCase(),
        externalUrl:
          mp.status === 'PUBLISHED'
            ? `http://localhost:3000/jobs/${slug}?utm_source=${mp.channel.toLowerCase()}`
            : null,
        viewsCount: mp.viewsCount,
        estimatedCost: mp.estimatedCost,
        errorMessage: mp.errorMessage ?? null,
        publishedAt: mp.status === 'PUBLISHED' ? daysAgo(10) : null,
      },
    });
  }

  await prisma.referralLink.createMany({
    data: [
      {
        employeeCode: 'NV12345',
        employeeEmail: 'interviewer@talentvision.vn',
        employeeName: 'Võ Đức Anh',
        departmentName: 'Kỹ thuật',
        jobId: 'job-backend',
        clicksCount: 28,
      },
      {
        employeeCode: 'NV00003',
        employeeEmail: 'hm.tech@talentvision.vn',
        employeeName: 'Lê Minh Tuấn',
        departmentName: 'Kỹ thuật',
        jobId: 'job-designer',
        clicksCount: 15,
      },
      {
        employeeCode: 'NV00004',
        employeeEmail: 'hm.biz@talentvision.vn',
        employeeName: 'Phạm Thị Lan',
        departmentName: 'Kinh doanh',
        jobId: 'job-ba',
        clicksCount: 19,
      },
    ],
  });

  // 9. 20 Realistic Vietnamese Candidates & Applications across Kanban stages
  interface SeedCandidateSpec {
    idx: number;
    fullName: string;
    email: string;
    phone: string;
    currentTitle: string;
    years: number;
    skills: string[];
    missingSkills: string[];
    jobId: 'job-backend' | 'job-ba' | 'job-designer';
    stage: 'NEW' | 'SCREENING' | 'INTERVIEW_1' | 'INTERVIEW_2' | 'OFFER' | 'HIRED' | 'REJECTED';
    source: string;
    referrerEmployeeId?: string;
    matchScore: number;
    appliedDaysAgo: number;
    stageEnteredDaysAgo: number; // >3 in SCREENING or >5 in INTERVIEW triggers SLA overdue
    marketingConsent: boolean;
    tags: string[];
    cvParseStatus?: 'PARSED' | 'MANUAL_REVIEW';
    rejectionReasonId?: string;
    rejectionNote?: string;
  }

  const candidateSpecs: SeedCandidateSpec[] = [
    // --- NEW (4) ---
    {
      idx: 1,
      fullName: 'Nguyễn Hoàng Nam',
      email: 'nam.nguyen@gmail.com',
      phone: '0901234501',
      currentTitle: 'Senior Node.js Engineer',
      years: 5,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL', 'Fastify', 'Docker'],
      missingSkills: ['AI / LLM Integration'],
      jobId: 'job-backend',
      stage: 'NEW',
      source: 'CAREER_PORTAL',
      matchScore: 91,
      appliedDaysAgo: 0,
      stageEnteredDaysAgo: 0,
      marketingConsent: true,
      tags: ['Node.js', 'High Match'],
    },
    {
      idx: 2,
      fullName: 'Trần Khánh Linh',
      email: 'linh.tran.ba@gmail.com',
      phone: '0901234502',
      currentTitle: 'Business Analyst',
      years: 3,
      skills: ['SRS / FRS & Use Case Specification', 'BPMN 2.0', 'UML', 'SQL', 'Figma'],
      missingSkills: ['IIBA Certification'],
      jobId: 'job-ba',
      stage: 'NEW',
      source: 'LINKEDIN',
      matchScore: 87,
      appliedDaysAgo: 1,
      stageEnteredDaysAgo: 1,
      marketingConsent: true,
      tags: ['BA', 'Enterprise SaaS'],
    },
    {
      idx: 3,
      fullName: 'Lê Quang Huy',
      email: 'huy.le.dev@gmail.com',
      phone: '0901234503',
      currentTitle: 'Backend Developer',
      years: 3,
      skills: ['Node.js', 'TypeScript', 'MySQL', 'REST API'],
      missingSkills: ['Docker & CI/CD', 'Fastify'],
      jobId: 'job-backend',
      stage: 'NEW',
      source: 'TOPCV',
      matchScore: 76,
      appliedDaysAgo: 1,
      stageEnteredDaysAgo: 1,
      marketingConsent: false,
      tags: ['Node.js'],
      cvParseStatus: 'MANUAL_REVIEW', // AC-17: Scanned PDF warning badge demo
    },
    {
      idx: 4,
      fullName: 'Phạm Ngọc Ánh',
      email: 'anh.pham.ux@gmail.com',
      phone: '0901234504',
      currentTitle: 'UI/UX Designer',
      years: 3,
      skills: ['Figma', 'Design Systems', 'Prototyping', 'User Research'],
      missingSkills: ['WCAG 2.1 Accessibility'],
      jobId: 'job-designer',
      stage: 'NEW',
      source: 'CAREER_PORTAL',
      matchScore: 84,
      appliedDaysAgo: 2,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['Figma', 'Design System'],
    },

    // --- SCREENING (4, including 2 SLA overdue > 3 business days) ---
    {
      idx: 5,
      fullName: 'Vũ Minh Quân',
      email: 'quan.vu.backend@gmail.com',
      phone: '0901234505',
      currentTitle: 'Senior Backend Developer',
      years: 4,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL', 'Prisma ORM', 'Docker'],
      missingSkills: ['AI / LLM Integration'],
      jobId: 'job-backend',
      stage: 'SCREENING',
      source: 'REFERRAL',
      referrerEmployeeId: 'NV12345',
      matchScore: 89,
      appliedDaysAgo: 8,
      stageEnteredDaysAgo: 6, // SLA OVERDUE (> 3 business days)
      marketingConsent: true,
      tags: ['Referral', 'Node.js', 'SLA Overdue'],
    },
    {
      idx: 6,
      fullName: 'Đỗ Thùy Trang',
      email: 'trang.do.ba@gmail.com',
      phone: '0901234506',
      currentTitle: 'IT Business Analyst',
      years: 4,
      skills: ['SRS / FRS & Use Case Specification', 'BPMN 2.0 & UML Modeling', 'SQL', 'HR-Tech Domain'],
      missingSkills: ['OpenAPI'],
      jobId: 'job-ba',
      stage: 'SCREENING',
      source: 'VIETNAMWORKS',
      matchScore: 90,
      appliedDaysAgo: 7,
      stageEnteredDaysAgo: 5, // SLA OVERDUE (> 3 business days)
      marketingConsent: true,
      tags: ['HR-Tech', 'Senior BA'],
    },
    {
      idx: 7,
      fullName: 'Hoàng Gia Bảo',
      email: 'bao.hoang.ux@gmail.com',
      phone: '0901234507',
      currentTitle: 'Product Designer',
      years: 3,
      skills: ['Figma & Design Systems', 'SaaS / Dashboard UX Design', 'Tailwind CSS'],
      missingSkills: ['User Research'],
      jobId: 'job-designer',
      stage: 'SCREENING',
      source: 'LINKEDIN',
      matchScore: 82,
      appliedDaysAgo: 3,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['SaaS UX'],
    },
    {
      idx: 8,
      fullName: 'Bùi Thanh Tùng',
      email: 'tung.bui.ts@gmail.com',
      phone: '0901234508',
      currentTitle: 'Fullstack TypeScript Engineer',
      years: 3,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL', 'React'],
      missingSkills: ['Fastify', 'CI/CD'],
      jobId: 'job-backend',
      stage: 'SCREENING',
      source: 'TOPCV',
      matchScore: 79,
      appliedDaysAgo: 2,
      stageEnteredDaysAgo: 1,
      marketingConsent: false,
      tags: ['TypeScript'],
    },

    // --- INTERVIEW_1 (3, including 1 SLA overdue > 5 business days) ---
    {
      idx: 9,
      fullName: 'Đặng Tuấn Kiệt',
      email: 'kiet.dang.node@gmail.com',
      phone: '0901234509',
      currentTitle: 'Senior Backend Engineer',
      years: 5,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL / SQL', 'Fastify', 'Docker & CI/CD'],
      missingSkills: ['AI / LLM Integration'],
      jobId: 'job-backend',
      stage: 'INTERVIEW_1',
      source: 'LINKEDIN',
      matchScore: 93,
      appliedDaysAgo: 10,
      stageEnteredDaysAgo: 8, // SLA OVERDUE (> 5 business days)
      marketingConsent: true,
      tags: ['Top Candidate', 'Node.js'],
    },
    {
      idx: 10,
      fullName: 'Ngô Phương Thảo',
      email: 'thao.ngo.ba@gmail.com',
      phone: '0901234510',
      currentTitle: 'Senior Business Analyst',
      years: 4,
      skills: ['SRS / FRS & Use Case Specification', 'BPMN 2.0 & UML Modeling', 'SQL & Data Modeling', 'Figma'],
      missingSkills: [],
      jobId: 'job-ba',
      stage: 'INTERVIEW_1',
      source: 'CAREER_PORTAL',
      matchScore: 92,
      appliedDaysAgo: 5,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['BPMN', 'Strong BA'],
    },
    {
      idx: 11,
      fullName: 'Trương Minh Khôi',
      email: 'khoi.truong.design@gmail.com',
      phone: '0901234511',
      currentTitle: 'Product Designer',
      years: 4,
      skills: ['Figma & Design Systems', 'SaaS / Dashboard UX Design', 'User Research & Prototyping', 'WCAG 2.1'],
      missingSkills: [],
      jobId: 'job-designer',
      stage: 'INTERVIEW_1',
      source: 'REFERRAL',
      referrerEmployeeId: 'NV00003',
      matchScore: 90,
      appliedDaysAgo: 4,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['Design System', 'Referral'],
    },

    // --- INTERVIEW_2 (2) ---
    {
      idx: 12,
      fullName: 'Lý Thành Đạt',
      email: 'dat.ly.architect@gmail.com',
      phone: '0901234512',
      currentTitle: 'Lead Backend Developer',
      years: 6,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL / SQL', 'Fastify / NestJS', 'Prisma ORM', 'Docker & CI/CD'],
      missingSkills: [],
      jobId: 'job-backend',
      stage: 'INTERVIEW_2',
      source: 'REFERRAL',
      referrerEmployeeId: 'NV12345',
      matchScore: 95,
      appliedDaysAgo: 9,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['Silver Medalist', 'Node.js', 'System Design'],
    },
    {
      idx: 13,
      fullName: 'Mai Lan Hương',
      email: 'huong.mai.ba@gmail.com',
      phone: '0901234513',
      currentTitle: 'Lead Business Analyst',
      years: 5,
      skills: ['SRS / FRS & Use Case Specification', 'BPMN 2.0 & UML Modeling', 'SQL & Data Modeling', 'HR-Tech Domain'],
      missingSkills: [],
      jobId: 'job-ba',
      stage: 'INTERVIEW_2',
      source: 'LINKEDIN',
      matchScore: 91,
      appliedDaysAgo: 8,
      stageEnteredDaysAgo: 1,
      marketingConsent: true,
      tags: ['Silver Medalist', 'HR-Tech BA'],
    },

    // --- OFFER (2) ---
    {
      idx: 14,
      fullName: 'Phan Quốc Hưng',
      email: 'hung.phan.backend@gmail.com',
      phone: '0901234514',
      currentTitle: 'Staff Node.js Engineer',
      years: 6,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL / SQL', 'Fastify', 'Prisma ORM', 'Docker', 'AI / LLM Integration'],
      missingSkills: [],
      jobId: 'job-backend',
      stage: 'OFFER',
      source: 'LINKEDIN',
      matchScore: 96,
      appliedDaysAgo: 11,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['Top 1%', 'Offer Sent'],
    },
    {
      idx: 15,
      fullName: 'Đinh Ngọc Mai',
      email: 'mai.dinh.design@gmail.com',
      phone: '0901234515',
      currentTitle: 'Senior Product Designer',
      years: 5,
      skills: ['Figma & Design Systems', 'SaaS / Dashboard UX Design', 'User Research & Prototyping', 'WCAG 2.1'],
      missingSkills: [],
      jobId: 'job-designer',
      stage: 'OFFER',
      source: 'CAREER_PORTAL',
      matchScore: 94,
      appliedDaysAgo: 10,
      stageEnteredDaysAgo: 1,
      marketingConsent: true,
      tags: ['Design Lead Potential'],
    },

    // --- HIRED (2) ---
    {
      idx: 16,
      fullName: 'Trịnh Đình Phong',
      email: 'phong.trinh.eng@gmail.com',
      phone: '0901234516',
      currentTitle: 'Senior Backend Engineer',
      years: 5,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL / SQL', 'Fastify', 'Prisma ORM', 'Docker & CI/CD'],
      missingSkills: [],
      jobId: 'job-backend',
      stage: 'HIRED',
      source: 'REFERRAL',
      referrerEmployeeId: 'NV12345',
      matchScore: 95,
      appliedDaysAgo: 14,
      stageEnteredDaysAgo: 3,
      marketingConsent: true,
      tags: ['Hired', 'Referral Winner'],
    },
    {
      idx: 17,
      fullName: 'Võ Thanh Hà',
      email: 'ha.vo.ba@gmail.com',
      phone: '0901234517',
      currentTitle: 'Senior Business Analyst',
      years: 4,
      skills: ['SRS / FRS & Use Case Specification', 'BPMN 2.0 & UML Modeling', 'SQL & Data Modeling', 'HR-Tech Domain'],
      missingSkills: [],
      jobId: 'job-ba',
      stage: 'HIRED',
      source: 'CAREER_PORTAL',
      matchScore: 93,
      appliedDaysAgo: 13,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['Hired', 'BA'],
    },

    // --- REJECTED (3, all with mandatory rejectionReasonId per BR-09) ---
    {
      idx: 18,
      fullName: 'Hà Văn Tiến',
      email: 'tien.ha.dev@gmail.com',
      phone: '0901234518',
      currentTitle: 'Junior Backend Developer',
      years: 1,
      skills: ['Node.js', 'JavaScript'],
      missingSkills: ['TypeScript', 'PostgreSQL / SQL', 'Docker & CI/CD'],
      jobId: 'job-backend',
      stage: 'REJECTED',
      source: 'TOPCV',
      matchScore: 58,
      appliedDaysAgo: 6,
      stageEnteredDaysAgo: 4,
      marketingConsent: true,
      tags: ['Junior'],
      rejectionReasonId: 'rej-exp',
      rejectionNote: 'Ứng viên mới có 1 năm kinh nghiệm, chưa đáp ứng mức Senior 3+ năm của vị trí.',
    },
    {
      idx: 19,
      fullName: 'Lương Mỹ Duyên',
      email: 'duyen.luong.ba@gmail.com',
      phone: '0901234519',
      currentTitle: 'Business Analyst',
      years: 3,
      skills: ['SRS / FRS', 'BPMN 2.0', 'SQL'],
      missingSkills: ['Enterprise SaaS'],
      jobId: 'job-ba',
      stage: 'REJECTED',
      source: 'VIETNAMWORKS',
      matchScore: 74,
      appliedDaysAgo: 7,
      stageEnteredDaysAgo: 3,
      marketingConsent: false,
      tags: ['Salary Mismatch'],
      rejectionReasonId: 'rej-salary',
      rejectionNote: 'Ứng viên kỳ vọng 42.000.000 VNĐ, vượt quá khung ngân sách tối đa 32.000.000 VNĐ.',
    },
    {
      idx: 20,
      fullName: 'Đoàn Gia Huy',
      email: 'huy.doan.ui@gmail.com',
      phone: '0901234520',
      currentTitle: 'Graphic & UI Designer',
      years: 2,
      skills: ['Figma', 'Illustration'],
      missingSkills: ['Design Systems', 'SaaS / Dashboard UX Design', 'User Research'],
      jobId: 'job-designer',
      stage: 'REJECTED',
      source: 'FACEBOOK',
      matchScore: 63,
      appliedDaysAgo: 5,
      stageEnteredDaysAgo: 2,
      marketingConsent: true,
      tags: ['UI Visual'],
      rejectionReasonId: 'rej-tech',
      rejectionNote: 'Portfolio thiên về Graphic Design, chưa có kinh nghiệm thiết kế luồng SaaS Dashboard phức tạp.',
    },
  ];

  const STAGE_PATH: Record<SeedCandidateSpec['stage'], string[]> = {
    NEW: ['NEW'],
    SCREENING: ['NEW', 'SCREENING'],
    INTERVIEW_1: ['NEW', 'SCREENING', 'INTERVIEW_1'],
    INTERVIEW_2: ['NEW', 'SCREENING', 'INTERVIEW_1', 'INTERVIEW_2'],
    OFFER: ['NEW', 'SCREENING', 'INTERVIEW_1', 'INTERVIEW_2', 'OFFER'],
    HIRED: ['NEW', 'SCREENING', 'INTERVIEW_1', 'INTERVIEW_2', 'OFFER', 'HIRED'],
    REJECTED: ['NEW', 'SCREENING', 'REJECTED'],
  };

  for (const spec of candidateSpecs) {
    const pad = String(spec.idx).padStart(2, '0');
    const pad4 = String(spec.idx).padStart(4, '0');
    const candId = `cand-${pad}`;
    const appId = `app-${pad}`;
    const trackingCode = `APP-2026-${pad4}`;
    const createdAt = daysAgo(spec.appliedDaysAgo, spec.idx % 6);
    const stageEnteredAt = daysAgo(spec.stageEnteredDaysAgo, spec.idx % 4);

    const mustHavePct = Math.min(100, Math.round(spec.matchScore + 3));
    const niceToHavePct = Math.max(45, Math.round(spec.matchScore - 8));
    const experiencePct = Math.min(100, Math.round(spec.years * 20));
    const educationPct = 90;

    const aiSummary = {
      label: '[AI Generated]',
      summary: `${spec.fullName} có ${spec.years} năm kinh nghiệm ở vị trí ${spec.currentTitle}, mức độ tương đồng đạt ${spec.matchScore}/100 so với tiêu chí JD.`,
      strengths: [
        `Nắm vững các kỹ năng trọng tâm: ${spec.skills.slice(0, 4).join(', ')}.`,
        `${spec.years} năm kinh nghiệm thực chiến trong môi trường phát triển sản phẩm.`,
      ],
      skillGaps:
        spec.missingSkills.length > 0
          ? spec.missingSkills.map((s) => `Cần kiểm chứng thêm kinh nghiệm thực tế về ${s}`)
          : ['Đáp ứng đầy đủ các tiêu chí bắt buộc trong JD'],
      gaps:
        spec.missingSkills.length > 0
          ? spec.missingSkills.map((s) => `Cần kiểm chứng thêm kinh nghiệm thực tế về ${s}`)
          : ['Đáp ứng đầy đủ các tiêu chí bắt buộc trong JD'],
      breakdown: {
        mustHave: mustHavePct,
        niceToHave: niceToHavePct,
        experience: experiencePct,
        education: educationPct,
        total: spec.matchScore,
        mustHavePct,
        niceToHavePct,
        experiencePct,
        educationPct,
        matchedSkills: spec.skills,
        missingSkills: spec.missingSkills,
      },
      generatedAt: createdAt.toISOString(),
    };

    const parsedProfile = {
      currentTitle: spec.currentTitle,
      yearsOfExperience: spec.years,
      skills: spec.skills,
      education: 'Đại học Bách Khoa / Đại học Quốc Gia',
      languages: ['Tiếng Việt (Bản ngữ)', 'Tiếng Anh (Chuyên ngành)'],
      summary: aiSummary.summary,
    };

    await prisma.candidate.create({
      data: {
        id: candId,
        email: spec.email,
        fullName: spec.fullName,
        phone: spec.phone,
        linkedinUrl: `https://linkedin.com/in/candidate-${pad}`,
        currentTitle: spec.currentTitle,
        yearsOfExperience: spec.years,
        marketingConsent: spec.marketingConsent,
        unsubscribeToken: `unsub-token-${pad}`,
        tagsJson: JSON.stringify(spec.tags),
        parsedProfileJson: JSON.stringify(parsedProfile),
        createdAt,
      },
    });

    await prisma.consentLog.create({
      data: {
        candidateId: candId,
        consentAgreed: true,
        marketingConsent: spec.marketingConsent,
        consentVersion: 'v2.0',
        ipAddress: `113.190.23.${10 + spec.idx}`,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0',
        createdAt,
      },
    });

    await prisma.application.create({
      data: {
        id: appId,
        trackingCode,
        jobId: spec.jobId,
        candidateId: candId,
        stage: spec.stage,
        version: STAGE_PATH[spec.stage].length,
        source: spec.source,
        referrerEmployeeId: spec.referrerEmployeeId ?? null,
        referralBonusStatus:
          spec.referrerEmployeeId
            ? spec.stage === 'HIRED'
              ? 'ELIGIBLE'
              : 'PENDING'
            : 'NONE',
        matchScore: spec.matchScore,
        aiSummaryJson: JSON.stringify(aiSummary),
        screeningAnswersJson: JSON.stringify([
          { questionId: 'sq-1', answer: `${spec.years} năm kinh nghiệm` },
          { questionId: 'sq-2', answer: 'Sẵn sàng nhận việc sau 2-4 tuần' },
        ]),
        cvFileName: `CV_${spec.fullName.replace(/\s+/g, '_')}.pdf`,
        cvFilePath: `/uploads/sample/CV_${pad}.pdf`,
        cvParseStatus: spec.cvParseStatus ?? 'PARSED',
        rejectionReasonId: spec.rejectionReasonId ?? null,
        rejectionNote: spec.rejectionNote ?? null,
        stageEnteredAt,
        createdAt,
      },
    });

    const pathStages = STAGE_PATH[spec.stage];
    for (let i = 0; i < pathStages.length; i++) {
      const fromStage = i === 0 ? null : pathStages[i - 1];
      const toStage = pathStages[i];
      const stepTime =
        i === pathStages.length - 1
          ? stageEnteredAt
          : new Date(createdAt.getTime() + i * 86_400_000);
      await prisma.applicationStatusHistory.create({
        data: {
          applicationId: appId,
          fromStage,
          toStage,
          changedById: i === 0 ? null : 'user-recruiter',
          note:
            i === 0
              ? 'Ứng viên nộp hồ sơ trực tuyến qua Career Portal'
              : toStage === 'REJECTED'
                ? spec.rejectionNote ?? 'Từ chối hồ sơ theo danh mục chuẩn'
                : `Chuyển vòng sang ${toStage}`,
          createdAt: stepTime,
        },
      });
    }
  }

  // 10. Interview Schedules & Scorecards (UC-ATS-07)
  const defaultAiQuestions = JSON.stringify({
    technical: [
      'Hãy mô tả cách bạn thiết kế schema cơ sở dữ liệu và xử lý optimistic locking cho bảng Kanban có nhiều Recruiter kéo-thả đồng thời?',
      'Khi tích hợp đồng bộ dữ liệu sang hệ thống thứ ba (như HRMS) gặp lỗi mạng, bạn thiết kế cơ chế Retry và Dead Letter Queue ra sao?',
    ],
    experience: [
      'Kể về một hệ thống phức tạp nhất bạn từng tối ưu hiệu năng truy vấn hoặc xử lý bất đồng bộ trong 2 năm gần đây.',
      'Bạn từng phối hợp với BA và Product Designer để làm rõ các quy tắc nghiệp vụ mâu thuẫn như thế nào?',
    ],
    behavioral: [
      'Khi có bất đồng về giải pháp kỹ thuật hoặc ưu tiên tính năng với đồng nghiệp, bạn giải quyết thế nào?',
    ],
    generatedAt: daysAgo(3).toISOString(),
  });

  const panelParticipants = JSON.stringify([
    { userId: 'user-hm-tech', name: 'Lê Minh Tuấn', email: 'hm.tech@talentvision.vn', role: 'HIRING_MANAGER' },
    { userId: 'user-interviewer', name: 'Võ Đức Anh', email: 'interviewer@talentvision.vn', role: 'INTERVIEWER' },
  ]);

  const interviews = [
    {
      id: 'int-01',
      applicationId: 'app-09', // Đặng Tuấn Kiệt (INTERVIEW_1)
      roundName: 'Phỏng vấn Vòng 1 - Đánh giá Kỹ thuật',
      roundStage: 'INTERVIEW_1',
      format: 'ONLINE',
      scheduledAt: daysFromNow(0, 3), // Later today
      durationMinutes: 60,
      meetingLink: 'https://meet.google.com/tvs-node-kiet',
      location: 'Google Meet',
      status: 'SCHEDULED',
      participantsJson: panelParticipants,
      aiQuestionsJson: defaultAiQuestions,
      icsUid: 'ics-int-01@talentvision.vn',
      createdById: 'user-recruiter',
    },
    {
      id: 'int-02',
      applicationId: 'app-10', // Ngô Phương Thảo (INTERVIEW_1)
      roundName: 'Phỏng vấn Vòng 1 - Nghiệp vụ BA',
      roundStage: 'INTERVIEW_1',
      format: 'ONLINE',
      scheduledAt: daysFromNow(1, 2), // Tomorrow
      durationMinutes: 60,
      meetingLink: 'https://meet.google.com/tvs-ba-thao',
      location: 'Google Meet',
      status: 'SCHEDULED',
      participantsJson: JSON.stringify([
        { userId: 'user-hm-biz', name: 'Phạm Thị Lan', email: 'hm.biz@talentvision.vn', role: 'HIRING_MANAGER' },
        { userId: 'user-interviewer', name: 'Võ Đức Anh', email: 'interviewer@talentvision.vn', role: 'INTERVIEWER' },
      ]),
      aiQuestionsJson: defaultAiQuestions,
      icsUid: 'ics-int-02@talentvision.vn',
      createdById: 'user-recruiter',
    },
    {
      id: 'int-03',
      applicationId: 'app-12', // Lý Thành Đạt (INTERVIEW_2)
      roundName: 'Phỏng vấn Vòng 2 - System Design & Culture Fit',
      roundStage: 'INTERVIEW_2',
      format: 'OFFLINE',
      scheduledAt: daysAgo(1),
      durationMinutes: 60,
      meetingLink: null,
      location: 'Phòng họp Fansipan - Tầng 12, Văn phòng Hà Nội',
      status: 'COMPLETED',
      participantsJson: panelParticipants,
      aiQuestionsJson: defaultAiQuestions,
      icsUid: 'ics-int-03@talentvision.vn',
      createdById: 'user-recruiter',
    },
    {
      id: 'int-04',
      applicationId: 'app-14', // Phan Quốc Hưng (OFFER)
      roundName: 'Phỏng vấn Vòng 2 - Chốt năng lực chuyên sâu',
      roundStage: 'INTERVIEW_2',
      format: 'ONLINE',
      scheduledAt: daysAgo(4),
      durationMinutes: 60,
      meetingLink: 'https://meet.google.com/tvs-final-hung',
      location: 'Google Meet',
      status: 'COMPLETED',
      participantsJson: panelParticipants,
      aiQuestionsJson: defaultAiQuestions,
      icsUid: 'ics-int-04@talentvision.vn',
      createdById: 'user-recruiter',
    },
  ];
  for (const iv of interviews) {
    await prisma.interviewSchedule.create({ data: iv });
  }

  // Scorecards (locked after submit per AC-28)
  await prisma.interviewEvaluation.createMany({
    data: [
      {
        id: 'eval-01',
        interviewId: 'int-03',
        interviewerId: 'user-interviewer',
        scoresJson: JSON.stringify([
          { criterion: 'expertise', label: 'Kiến thức chuyên môn', score: 5, comment: 'Nắm rất chắc Node.js, Prisma, SQL' },
          { criterion: 'problem_solving', label: 'Kỹ năng giải quyết vấn đề', score: 4, comment: 'Thiết kế hệ thống mạch lạc' },
          { criterion: 'communication', label: 'Kỹ năng giao tiếp', score: 4, comment: 'Trình bày rõ ràng' },
          { criterion: 'culture_fit', label: 'Độ phù hợp văn hóa', score: 5, comment: 'Chủ động, tinh thần ownership cao' },
        ]),
        totalScore: 4.5,
        strengths: 'Tư duy kiến trúc hệ thống xuất sắc, kinh nghiệm thực chiến với TypeScript và phân tách module rõ ràng.',
        weaknesses: 'Cần thêm thời gian làm quen với quy trình phê duyệt đa cấp trong domain HR-Tech.',
        recommendation: 'RECOMMEND_HIRE',
        isLocked: true,
        submittedAt: daysAgo(1),
      },
      {
        id: 'eval-02',
        interviewId: 'int-03',
        interviewerId: 'user-hm-tech',
        scoresJson: JSON.stringify([
          { criterion: 'expertise', label: 'Kiến thức chuyên môn', score: 5, comment: 'Kinh nghiệm sâu' },
          { criterion: 'problem_solving', label: 'Kỹ năng giải quyết vấn đề', score: 5, comment: 'Xử lý tình huống rất tốt' },
          { criterion: 'communication', label: 'Kỹ năng giao tiếp', score: 4, comment: 'Giao tiếp gãy gọn' },
          { criterion: 'culture_fit', label: 'Độ phù hợp văn hóa', score: 4, comment: 'Phù hợp đội ngũ' },
        ]),
        totalScore: 4.5,
        strengths: 'Đáp ứng vượt kỳ vọng về khả năng thiết kế API và xử lý đồng thời.',
        weaknesses: 'Không có điểm yếu đáng kể.',
        recommendation: 'RECOMMEND_HIRE',
        isLocked: true,
        submittedAt: daysAgo(1),
      },
      {
        id: 'eval-03',
        interviewId: 'int-04',
        interviewerId: 'user-interviewer',
        scoresJson: JSON.stringify([
          { criterion: 'expertise', label: 'Kiến thức chuyên môn', score: 5 },
          { criterion: 'problem_solving', label: 'Kỹ năng giải quyết vấn đề', score: 5 },
          { criterion: 'communication', label: 'Kỹ năng giao tiếp', score: 5 },
          { criterion: 'culture_fit', label: 'Độ phù hợp văn hóa', score: 5 },
        ]),
        totalScore: 5.0,
        strengths: 'Ứng viên xuất sắc toàn diện cả về kỹ thuật Backend lẫn kinh nghiệm tích hợp AI.',
        weaknesses: 'Mức lương đề xuất ở ngưỡng cận trên của khung ngân sách.',
        recommendation: 'RECOMMEND_HIRE',
        isLocked: true,
        submittedAt: daysAgo(3),
      },
    ],
  });

  // 11. Offers (UC-ATS-08: 1 SENT, 1 PENDING_SPECIAL_APPROVAL budgetExceeded, 2 ACCEPTED)
  const offers = [
    {
      id: 'offer-01',
      code: 'OFF-2026-001',
      applicationId: 'app-14', // Phan Quốc Hưng (OFFER)
      version: 1,
      templateKey: 'OFFER_LETTER',
      baseSalary: 46_000_000,
      allowance: 2_000_000,
      bonus: 4_000_000,
      probationMonths: 2,
      probationRate: 85,
      startDate: daysFromNow(14),
      expiresAt: daysFromNow(3),
      status: 'SENT',
      budgetExceeded: false,
      secretToken: 'offer-demo-token-001',
      viewedAt: daysAgo(0, 4),
      approvalHistoryJson: JSON.stringify([
        {
          level: 1,
          action: 'APPROVE',
          actorId: 'user-leader',
          actorName: 'Đặng Quốc Bảo',
          actorRole: 'LEADERSHIP',
          by: 'Đặng Quốc Bảo (VP of People & C&B)',
          reason: 'Mức lương nằm trong khung ngân sách REQ-2026-001 (35-50tr). Đồng ý phát hành Offer.',
          at: daysAgo(1).toISOString(),
        },
      ]),
      createdById: 'user-recruiter',
      createdAt: daysAgo(2),
    },
    {
      id: 'offer-02',
      code: 'OFF-2026-002',
      applicationId: 'app-15', // Đinh Ngọc Mai (OFFER - vượt khung ngân sách 38tr của req-designer -> AC-35)
      version: 1,
      templateKey: 'OFFER_LETTER',
      baseSalary: 40_000_000,
      allowance: 1_500_000,
      bonus: 3_000_000,
      probationMonths: 2,
      probationRate: 85,
      startDate: daysFromNow(21),
      expiresAt: daysFromNow(3),
      status: 'PENDING_SPECIAL_APPROVAL',
      budgetExceeded: true,
      secretToken: 'offer-demo-token-002',
      approvalHistoryJson: JSON.stringify([
        {
          level: 0,
          action: 'SUBMIT',
          actorId: 'user-recruiter',
          actorName: 'Trần Thu Hà',
          actorRole: 'RECRUITER',
          by: 'Trần Thu Hà',
          reason: 'Ứng viên có 5 năm kinh nghiệm Design System xuất sắc, đề xuất vượt khung 2.000.000 VNĐ.',
          at: daysAgo(1).toISOString(),
        },
      ]),
      createdById: 'user-recruiter',
      createdAt: daysAgo(1),
    },
    {
      id: 'offer-03',
      code: 'OFF-2026-003',
      applicationId: 'app-16', // Trịnh Đình Phong (HIRED)
      version: 1,
      templateKey: 'OFFER_LETTER',
      baseSalary: 45_000_000,
      allowance: 2_000_000,
      bonus: 5_000_000,
      probationMonths: 2,
      probationRate: 85,
      startDate: daysFromNow(7),
      expiresAt: daysAgo(3),
      status: 'ACCEPTED',
      budgetExceeded: false,
      secretToken: 'offer-demo-token-003',
      viewedAt: daysAgo(5),
      respondedAt: daysAgo(4), // req-backend approved 16 days ago -> Time-to-Hire = 12 days
      responderIp: '113.190.44.12',
      approvalHistoryJson: JSON.stringify([
        {
          level: 1,
          action: 'APPROVE',
          actorId: 'user-leader',
          actorName: 'Đặng Quốc Bảo',
          actorRole: 'LEADERSHIP',
          by: 'Đặng Quốc Bảo',
          reason: 'Phê duyệt gói đãi ngộ Senior Backend.',
          at: daysAgo(6).toISOString(),
        },
      ]),
      createdById: 'user-recruiter',
      createdAt: daysAgo(6),
    },
    {
      id: 'offer-04',
      code: 'OFF-2026-004',
      applicationId: 'app-17', // Võ Thanh Hà (HIRED)
      version: 1,
      templateKey: 'OFFER_LETTER',
      baseSalary: 28_000_000,
      allowance: 1_500_000,
      bonus: 2_500_000,
      probationMonths: 2,
      probationRate: 85,
      startDate: daysFromNow(10),
      expiresAt: daysAgo(1),
      status: 'ACCEPTED',
      budgetExceeded: false,
      secretToken: 'offer-demo-token-004',
      viewedAt: daysAgo(3),
      respondedAt: daysAgo(2), // req-ba approved 14 days ago -> Time-to-Hire = 12 days
      responderIp: '113.190.44.88',
      approvalHistoryJson: JSON.stringify([
        {
          level: 1,
          action: 'APPROVE',
          actorId: 'user-leader',
          actorName: 'Đặng Quốc Bảo',
          actorRole: 'LEADERSHIP',
          by: 'Đặng Quốc Bảo',
          reason: 'Phê duyệt gói đãi ngộ Senior BA.',
          at: daysAgo(4).toISOString(),
        },
      ]),
      createdById: 'user-recruiter',
      createdAt: daysAgo(4),
    },
  ];
  for (const off of offers) {
    await prisma.offer.create({ data: off });
  }

  // 12. Preboarding Records (UC-ATS-09)
  const defaultChecklist = (allDone: boolean) =>
    JSON.stringify([
      { id: 'chk-it-1', owner: 'IT', group: 'IT', title: 'Cấp phát MacBook Pro & màn hình làm việc', label: 'Cấp phát MacBook Pro & màn hình làm việc', done: allDone },
      { id: 'chk-it-2', owner: 'IT', group: 'IT', title: 'Khởi tạo tài khoản Email @talentvision.vn, GitHub & Slack', label: 'Khởi tạo tài khoản Email @talentvision.vn, GitHub & Slack', done: allDone },
      { id: 'chk-adm-1', owner: 'ADMIN_OFFICE', group: 'ADMIN', title: 'Làm thẻ từ ra vào tòa nhà & bố trí chỗ ngồi', label: 'Làm thẻ từ ra vào tòa nhà & bố trí chỗ ngồi', done: allDone },
      { id: 'chk-hr-1', owner: 'HR', group: 'HR', title: 'Soạn thảo Hợp đồng thử việc & chuẩn bị Welcome Kit', label: 'Soạn thảo Hợp đồng thử việc & chuẩn bị Welcome Kit', done: true },
    ]);

  const defaultWelcomeKit = JSON.stringify({
    time: '08:45 Sáng',
    location: 'Quầy Lễ tân Tầng 12 - Tòa nhà TalentVision Tower, Hà Nội',
    dressCode: 'Smart Casual (Lịch sự, thoải mái)',
    bring: [
      'Bản gốc Căn cước công dân (CCCD) để đối chiếu',
      'Bản sao công chứng Bằng tốt nghiệp Đại học & các chứng chỉ',
      '02 ảnh thẻ 3x4 nền trắng chụp trong 6 tháng gần nhất',
    ],
  });

  await prisma.preboardingRecord.createMany({
    data: [
      {
        id: 'pre-01',
        applicationId: 'app-16', // Trịnh Đình Phong (DOCS_SUBMITTED ready for verification & HRMS sync)
        secretToken: 'preboard-demo-token-001',
        status: 'DOCS_SUBMITTED',
        encryptedIdentityJson: encryptIdentityData({
          fullName: 'Trịnh Đình Phong',
          idNumber: '001095012345',
          cccdNumber: '001095012345',
          bankName: 'Vietcombank - CN Sở Giao Dịch Hà Nội',
          bankAccount: '0011004567890',
          taxCode: '8412345678',
          address: 'Số 18 Lý Thường Kiệt, Quận Hoàn Kiếm, Hà Nội',
        }),
        docsJson: JSON.stringify([
          { type: 'ID_FRONT', fileName: 'CCCD_MatTruoc_TrinhDinhPhong.jpg', filePath: '/uploads/sample/cccd_front.jpg', uploadedAt: daysAgo(2).toISOString(), status: 'OK' },
          { type: 'ID_BACK', fileName: 'CCCD_MatSau_TrinhDinhPhong.jpg', filePath: '/uploads/sample/cccd_back.jpg', uploadedAt: daysAgo(2).toISOString(), status: 'OK' },
          { type: 'DEGREE', fileName: 'BangDaiHoc_CNTT_BKHN.pdf', filePath: '/uploads/sample/degree_bkhn.pdf', uploadedAt: daysAgo(2).toISOString(), status: 'OK' },
        ]),
        managerInfoJson: JSON.stringify({
          name: 'Lê Minh Tuấn',
          title: 'Engineering Director',
          email: 'hm.tech@talentvision.vn',
          phone: '0912345678',
          message: 'Chào mừng Phong gia nhập đội ngũ Core Engineering của TalentVision! Hẹn gặp em sáng thứ Hai.',
        }),
        buddyInfoJson: JSON.stringify({
          name: 'Võ Đức Anh',
          title: 'Principal Software Architect',
          email: 'interviewer@talentvision.vn',
          phone: '0987654321',
          message: 'Mình là Buddy đồng hành cùng Phong trong 2 tuần đầu tiên để setup môi trường và làm quen kiến trúc hệ thống.',
        }),
        welcomeKitJson: defaultWelcomeKit,
        checklistJson: defaultChecklist(false),
      },
      {
        id: 'pre-02',
        applicationId: 'app-17', // Võ Thanh Hà (Already SYNCED_HRMS)
        secretToken: 'preboard-demo-token-002',
        status: 'SYNCED_HRMS',
        encryptedIdentityJson: encryptIdentityData({
          fullName: 'Võ Thanh Hà',
          idNumber: '079196054321',
          cccdNumber: '079196054321',
          bankName: 'Techcombank - CN Sài Gòn',
          bankAccount: '19034567890012',
          taxCode: '8498765432',
          address: '120 Nguyễn Huệ, Quận 1, TP.HCM',
        }),
        docsJson: JSON.stringify([
          { type: 'ID_FRONT', fileName: 'CCCD_MatTruoc_VoThanhHa.jpg', filePath: '/uploads/sample/cccd_front_ha.jpg', uploadedAt: daysAgo(1).toISOString(), status: 'OK' },
          { type: 'DEGREE', fileName: 'BangCuNhan_MIS_UEH.pdf', filePath: '/uploads/sample/degree_ueh.pdf', uploadedAt: daysAgo(1).toISOString(), status: 'OK' },
        ]),
        managerInfoJson: JSON.stringify({
          name: 'Phạm Thị Lan',
          title: 'Business & Product Operations Director',
          email: 'hm.biz@talentvision.vn',
          phone: '0918888999',
          message: 'Chào mừng Hà đến với team BA của TalentVision!',
        }),
        buddyInfoJson: JSON.stringify({
          name: 'Trần Thu Hà',
          title: 'Senior Talent Acquisition Specialist',
          email: 'recruiter@talentvision.vn',
          phone: '0909111222',
        }),
        welcomeKitJson: defaultWelcomeKit,
        hrmsEmployeeId: 'EMP-2026-089',
        hrmsSyncedAt: daysAgo(1),
        checklistJson: defaultChecklist(true),
        verifiedById: 'user-recruiter',
        verifiedAt: daysAgo(1),
      },
    ],
  });

  // 13. Talent Pools & CRM Campaigns (UC-ATS-10)
  await prisma.talentPool.create({
    data: {
      id: 'pool-backend',
      name: 'Senior Backend & Architecture Pool',
      description: 'Nhóm ứng viên kỹ sư Backend Node.js / TypeScript điểm cao và Silver Medalists từ các đợt tuyển trước.',
      tagsJson: JSON.stringify(['Silver Medalist', 'Node.js', 'TypeScript', 'System Design']),
      createdById: 'user-recruiter',
    },
  });
  await prisma.talentPool.create({
    data: {
      id: 'pool-product',
      name: 'Product & Business Analyst Talents',
      description: 'Kho ứng viên tiềm năng mảng Business Analyst và Product Designer cho hệ sinh thái SaaS.',
      tagsJson: JSON.stringify(['BA', 'Product Designer', 'HR-Tech', 'Figma']),
      createdById: 'user-recruiter',
    },
  });

  await prisma.talentPoolMember.createMany({
    data: [
      {
        poolId: 'pool-backend',
        candidateId: 'cand-12', // Lý Thành Đạt
        tagsJson: JSON.stringify(['Silver Medalist', 'Node.js', 'System Design']),
        note: 'Điểm phỏng vấn vòng 2 đạt 4.5/5, rất phù hợp cho các vị trí Lead/Senior Backend.',
        addedById: 'user-recruiter',
      },
      {
        poolId: 'pool-backend',
        candidateId: 'cand-05', // Vũ Minh Quân
        tagsJson: JSON.stringify(['Node.js', 'Prisma']),
        note: 'Ứng viên được giới thiệu nội bộ, nền tảng kỹ thuật vững.',
        addedById: 'user-recruiter',
      },
      {
        poolId: 'pool-backend',
        candidateId: 'cand-08', // Bùi Thanh Tùng (marketingConsent = false -> tests AC-42 exclusion)
        tagsJson: JSON.stringify(['TypeScript']),
        note: 'Ứng viên chưa đồng ý marketing_consent (hệ thống tự động lọc khi gửi chiến dịch).',
        addedById: 'user-recruiter',
      },
      {
        poolId: 'pool-product',
        candidateId: 'cand-13', // Mai Lan Hương
        tagsJson: JSON.stringify(['Silver Medalist', 'HR-Tech BA']),
        note: 'Kinh nghiệm BA domain HR-Tech rất sâu.',
        addedById: 'user-recruiter',
      },
      {
        poolId: 'pool-product',
        candidateId: 'cand-11', // Trương Minh Khôi
        tagsJson: JSON.stringify(['Design System', 'Figma']),
        note: 'Portfolio Design System ấn tượng.',
        addedById: 'user-recruiter',
      },
    ],
  });

  await prisma.reengagementCampaign.create({
    data: {
      id: 'camp-01',
      name: 'Chiến dịch mời ứng tuyển Senior Backend Q4/2026',
      poolId: 'pool-backend',
      jobId: 'job-backend',
      templateKey: 'REENGAGEMENT',
      subject: '[TalentVision] Cơ hội Senior Backend Developer (Node.js/TypeScript) mới mở tuyển',
      body: 'Xin chào {candidate_name}, TalentVision vừa mở thêm định biên cho đội ngũ Core Backend với khung đãi ngộ hấp dẫn 35-50 triệu VNĐ.',
      status: 'SENT',
      sentCount: 2,
      excludedCount: 1, // cand-08 excluded due to marketingConsent = false (AC-42)
      openedCount: 2,
      clickedCount: 1,
      reappliedCount: 1,
      sentAt: daysAgo(3),
      createdById: 'user-recruiter',
    },
  });

  // 14. Career Portal CMS Content (UC-ATS-02)
  await prisma.cmsContent.create({
    data: {
      id: 'default',
      status: 'PUBLISHED',
      heroTitle: 'Quy trình tuyển dụng rõ ràng, từ ngày bạn nộp CV.',
      heroSubtitle:
        'Tại TalentVision, mọi hồ sơ đều được phản hồi minh bạch trong 3 ngày làm việc. Bạn luôn biết mình đang ở bước nào trên hành trình gia nhập đội ngũ.',
      heroImageUrl: '/images/hero-team.jpg',
      coreValuesJson: JSON.stringify([
        {
          title: 'Minh bạch từ ngày đầu tiên',
          description: 'Khung lương rõ ràng trên từng tin tuyển dụng, tra cứu tiến độ hồ sơ trực tuyến theo thời gian thực.',
          icon: 'ShieldCheck',
        },
        {
          title: 'Tôn trọng dữ liệu & công bằng',
          description: '100% tuân thủ Nghị định 13/2023/NĐ-CP. AI chỉ hỗ trợ tóm tắt kỹ năng, con người luôn là người ra quyết định cuối cùng.',
          icon: 'Scale',
        },
        {
          title: 'Trao quyền & phát triển bền vững',
          description: 'Mỗi tân binh đều có Manager định hướng lộ trình và Buddy đồng hành ngay từ giai đoạn Pre-boarding.',
          icon: 'Sparkles',
        },
      ]),
      benefitsJson: JSON.stringify([
        {
          title: 'Đãi ngộ xứng tầm & xét duyệt 2 lần/năm',
          description: 'Lương tháng 13, thưởng hiệu suất theo quý và thưởng giới thiệu nhân tài (Referral Bonus) lên đến 8.000.000 VNĐ.',
        },
        {
          title: 'Làm việc Hybrid & trang bị MacBook Pro',
          description: 'Chủ động kết hợp làm việc tại văn phòng và từ xa, cấp phát đầy đủ thiết bị hiện đại ngay ngày đầu nhận việc.',
        },
        {
          title: 'Bảo hiểm sức khỏe cao cấp & 15 ngày phép',
          description: 'Gói bảo hiểm chăm sóc sức khỏe toàn diện cho nhân viên và người thân cùng ngân sách học tập 15 triệu/năm.',
        },
      ]),
      testimonialsJson: JSON.stringify([
        {
          name: 'Võ Đức Anh',
          role: 'Principal Software Architect (3 năm tại TalentVision)',
          quote: 'Điều mình thích nhất ở TalentVision là văn hóa kỹ thuật thực chất: mọi thiết kế đều được thảo luận thẳng thắn và ưu tiên sự đơn giản, tin cậy.',
        },
        {
          name: 'Phạm Thị Lan',
          role: 'Business & Product Operations Director',
          quote: 'Từ lúc nộp CV đến khi nhận Offer chỉ mất đúng 10 ngày với phản hồi cực kỳ chi tiết sau mỗi vòng phỏng vấn.',
        },
        {
          name: 'Trịnh Đình Phong',
          role: 'Senior Backend Engineer (Tân binh Q4/2026)',
          quote: 'Cổng Pre-boarding giúp mình biết trước Manager và Buddy sẽ đồng hành cùng mình trước cả ngày đầu đi làm, không hề bỡ ngỡ.',
        },
      ]),
      lifePhotosJson: JSON.stringify([
        { url: '/images/life-engineering.jpg', caption: 'Buổi Architecture Review hàng tuần của khối Kỹ thuật' },
        { url: '/images/life-townhall.jpg', caption: 'Product Townhall chia sẻ lộ trình sản phẩm toàn công ty' },
        { url: '/images/life-onboarding.jpg', caption: 'Chào đón các thành viên mới cùng Buddy trong ngày Day-1' },
      ]),
      faqsJson: JSON.stringify([
        {
          question: 'Sau khi nộp CV bao lâu tôi sẽ nhận được phản hồi?',
          answer: 'Đội ngũ Tuyển dụng và Hiring Manager cam kết sàng lọc và phản hồi trong tối đa 3 ngày làm việc kể từ lúc bạn nộp hồ sơ. Bạn cũng có thể tra cứu trực tiếp bằng mã APP-xxxx trên trang Theo dõi trạng thái.',
        },
        {
          question: 'Dữ liệu cá nhân và CV của tôi được bảo vệ như thế nào?',
          answer: 'TalentVision tuân thủ nghiêm ngặt Nghị định 13/2023/NĐ-CP về Bảo vệ dữ liệu cá nhân. Hồ sơ chỉ phục vụ mục đích tuyển dụng theo đúng điều khoản Consent bạn đã xác nhận, và bạn có quyền yêu cầu xóa hoặc hủy nhận tin bất kỳ lúc nào.',
        },
        {
          question: 'Quy trình phỏng vấn tại TalentVision gồm mấy vòng?',
          answer: 'Thông thường quy trình gồm 4 bước tinh gọn: (1) Tiếp nhận & Sàng lọc CV -> (2) Phỏng vấn chuyên môn/kỹ thuật -> (3) Phỏng vấn văn hóa & định hướng cùng Hiring Manager -> (4) Gửi Offer trực tuyến.',
        },
        {
          question: 'Tôi có thể ứng tuyển nhiều vị trí hoặc được nhân viên nội bộ giới thiệu không?',
          answer: 'Hoàn toàn được! Hệ thống tự động nhận diện qua email để giữ lịch sử ứng tuyển của bạn. Nếu bạn có mã giới thiệu từ nhân viên TalentVision (?ref=NVxxxxx), hãy nhập vào biểu mẫu để hồ sơ được ưu tiên gắn nhãn Referral.',
        },
      ]),
      contactJson: JSON.stringify({
        email: 'careers@talentvision.vn',
        phone: '024 7300 8899',
        address: 'Tầng 12, Tòa nhà TalentVision Tower, Quận Hoàn Kiếm, Hà Nội & Quận 1, TP.HCM',
      }),
      eventsJson: JSON.stringify([
        {
          title: 'TalentVision Engineering Open Day: AI in Modern ATS',
          date: daysFromNow(14).toISOString().slice(0, 10),
          location: 'Văn phòng Hà Nội & Livestream',
          url: 'https://talentvision.vn/events/open-day',
        },
      ]),
      updatedById: 'user-recruiter',
    },
  });

  // 15. Job Alert Subscriptions & Initial Append-Only Audit Logs
  await prisma.jobAlertSubscription.createMany({
    data: [
      {
        email: 'candidate.interested@gmail.com',
        departmentId: 'dept-tech',
        keyword: 'Backend Node.js',
        unsubscribeToken: 'alert-unsub-001',
      },
      {
        email: 'ba.community@gmail.com',
        departmentId: 'dept-biz',
        keyword: 'Business Analyst',
        unsubscribeToken: 'alert-unsub-002',
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorId: 'user-admin',
        actorEmail: 'admin@talentvision.vn',
        action: 'SAMPLE_DATA_RESET',
        entityType: 'SYSTEM',
        entityId: 'seed-v2.0',
        ipAddress: '127.0.0.1',
        detailsJson: JSON.stringify({
          message: 'Khởi tạo dữ liệu mẫu chuẩn hóa: 6 tài khoản (5 vai trò), 3 Requisitions, 3 Jobs, 20 Candidates & Applications.',
        }),
        createdAt: daysAgo(15),
      },
      {
        actorId: 'user-leader',
        actorEmail: 'leader@talentvision.vn',
        action: 'APPROVE',
        entityType: 'JobRequisition',
        entityId: 'req-backend',
        ipAddress: '10.0.0.12',
        detailsJson: JSON.stringify({ code: 'REQ-2026-001', level: 2, status: 'APPROVED' }),
        createdAt: daysAgo(16),
      },
      {
        actorId: 'user-recruiter',
        actorEmail: 'recruiter@talentvision.vn',
        action: 'PUBLISH',
        entityType: 'Job',
        entityId: 'job-backend',
        ipAddress: '10.0.0.25',
        detailsJson: JSON.stringify({ slug: 'backend-developer', status: 'OPEN' }),
        createdAt: daysAgo(15),
      },
      {
        actorId: 'user-leader',
        actorEmail: 'leader@talentvision.vn',
        action: 'APPROVE',
        entityType: 'Offer',
        entityId: 'offer-01',
        ipAddress: '10.0.0.12',
        detailsJson: JSON.stringify({ code: 'OFF-2026-001', candidate: 'Phan Quốc Hưng', baseSalary: 46_000_000 }),
        createdAt: daysAgo(1),
      },
      {
        actorId: 'user-recruiter',
        actorEmail: 'recruiter@talentvision.vn',
        action: 'HRMS_SYNC',
        entityType: 'PreboardingRecord',
        entityId: 'pre-02',
        ipAddress: '10.0.0.25',
        detailsJson: JSON.stringify({ hrmsEmployeeId: 'EMP-2026-089', maskedIdNumber: '********4321' }),
        createdAt: daysAgo(1),
      },
    ],
  });

  return {
    users: users.length,
    requisitions: requisitions.length,
    jobs: jobs.length,
    candidates: candidateSpecs.length,
    applications: candidateSpecs.length,
    interviews: interviews.length,
    offers: offers.length,
    preboardingRecords: 2,
    talentPools: 2,
  };
}

// Direct CLI execution: `npx.cmd tsx prisma/seed.ts`
const isDirectRun =
  typeof process.argv[1] === 'string' &&
  (import.meta.url === pathToFileURL(process.argv[1]).href ||
    process.argv[1].replace(/\\/g, '/').endsWith('prisma/seed.ts'));

if (isDirectRun) {
  const prisma = new PrismaClient();
  resetSampleData(prisma)
    .then((summary) => {
      console.log('✔ TalentVision ATS sample data seeded successfully:', summary);
    })
    .catch((err) => {
      console.error('✖ Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
