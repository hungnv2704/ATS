export type EmploymentType = 'ONSITE' | 'HYBRID' | 'REMOTE';

export interface JobSummary {
  id: string;
  slug: string;
  title: string;
  department?: { id: string; name: string } | null;
  location?: { id: string; name: string } | null;
  employmentType: EmploymentType;
  level?: string | { name: string } | null;
  expiredDate?: string | null;
  referralBonus?: number | string | null;
}

export interface ScreeningQuestion {
  id: string;
  question: string;
  required?: boolean;
  type?: 'text' | 'number';
}

export interface JobDetail extends JobSummary {
  description?: string;
  requirements?: string;
  benefits?: string;
  screeningQuestions?: ScreeningQuestion[];
}

export interface CmsContent {
  heroTitle?: string;
  heroSubtitle?: string;
  benefits?: string[];
  quotes?: { name: string; role: string; quote: string }[];
  faqs?: { q: string; a: string }[];
}

export type Stage = 'NEW' | 'SCREENING' | 'INTERVIEW_1' | 'INTERVIEW_2' | 'OFFER' | 'HIRED' | 'REJECTED';

export interface TrackResult {
  trackingCode: string;
  jobTitle?: string;
  stage: Stage;
  appliedAt?: string;
  expectedFeedbackDate?: string | null;
  upcomingInterview?: {
    roundName?: string;
    scheduledAt: string;
    format: 'ONLINE' | 'OFFLINE';
    meetingLink?: string | null;
    location?: string | null;
  } | null;
  offerSummary?: {
    status: 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
    version: number;
    expiresAt: string;
  } | null;
  hasPreboarding?: boolean;
}

export interface OfferView {
  candidateName?: string;
  jobTitle?: string;
  baseSalary?: number;
  allowance?: number;
  bonus?: number;
  probationMonths?: number;
  probationRate?: number;
  startDate?: string;
  expiresAt?: string;
  status: string;
  version?: number | string;
}

export interface Person {
  name?: string;
  title?: string;
  email?: string;
}

export interface PreboardingView {
  candidateName?: string;
  jobTitle?: string;
  startDate?: string;
  status: string;
  dayOneInfo?: { time?: string; location?: string; bring?: string[] };
  manager?: Person;
  buddy?: Person;
}

export const EMPLOYMENT_LABEL: Record<EmploymentType, { vi: string; en: string }> = {
  ONSITE: { vi: 'Tại văn phòng', en: 'On-site' },
  HYBRID: { vi: 'Hybrid', en: 'Hybrid' },
  REMOTE: { vi: 'Remote', en: 'Remote' },
};
