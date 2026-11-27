import type { Role, Stage } from './types';

export const nameOf = (v: string | { name: string } | null | undefined): string =>
  !v ? '—' : typeof v === 'string' ? v : v.name;

const nf = new Intl.NumberFormat('vi-VN');
export const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? '—' : nf.format(n));
export const fmtVnd = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${nf.format(n)} ₫`);
export const fmtMillions = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `${(n / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr ₫`;

export const fmtDate = (s?: string | null) => {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(+d) ? '—' : d.toLocaleDateString('vi-VN');
};
export const fmtDateTime = (s?: string | null) => {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(+d) ? '—' : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
};
export const fmtTime = (s: string) => new Date(s).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export function timeAgo(s?: string | null) {
  if (!s) return '—';
  const diff = Date.now() - new Date(s).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} ngày trước`;
  return fmtDate(s);
}

export const daysSince = (s?: string | null) => (s ? Math.floor((Date.now() - new Date(s).getTime()) / 86_400_000) : 0);

export const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

export const stageTone: Record<Stage, string> = {
  NEW: 'bg-hover text-mute',
  SCREENING: 'bg-accent/15 text-accent',
  INTERVIEW_1: 'bg-warn-bg text-warn',
  INTERVIEW_2: 'bg-warn-bg text-warn',
  OFFER: 'bg-lime/15 text-lime',
  HIRED: 'bg-lime/20 text-lime',
  REJECTED: 'bg-danger-bg text-danger',
};

/** Role capability matrix — UI only; backend always re-validates. */
export const can = {
  manageRequisitions: (r?: Role) => !!r && ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'].includes(r),
  approveRequisition: (r?: Role) => !!r && ['ADMIN', 'HIRING_MANAGER', 'LEADERSHIP'].includes(r),
  manageJobs: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  moveCandidates: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  scheduleInterview: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  submitScorecard: (r?: Role) => !!r && ['ADMIN', 'INTERVIEWER', 'HIRING_MANAGER'].includes(r),
  unlockScorecard: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  manageOffers: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  approveOffer: (r?: Role) => !!r && ['ADMIN', 'HIRING_MANAGER', 'LEADERSHIP'].includes(r),
  manageTalent: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  manageCms: (r?: Role) => !!r && ['ADMIN', 'RECRUITER'].includes(r),
  viewReports: (r?: Role) => !!r && ['ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'LEADERSHIP'].includes(r),
  admin: (r?: Role) => r === 'ADMIN',
};
