'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, list } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { EMPLOYMENT_LABEL, type EmploymentType, type JobSummary } from '@/lib/types';
import { JobDrawer } from './JobDrawer';

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
}

export function JobList() {
  const { t, lang, openApply } = useApp();
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState('');
  const [type, setType] = useState('');
  const [loc, setLoc] = useState('');
  const [selected, setSelected] = useState<JobSummary | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<unknown>('/public/jobs');
      const items = list<JobSummary>(data);
      setJobs(items);
      const slug = new URLSearchParams(window.location.search).get('job');
      if (slug) setSelected((cur) => cur ?? items.find((j) => j.slug === slug) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Không tải được danh sách việc làm.', 'Could not load jobs.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setQuery(input.trim()), 300);
    return () => window.clearTimeout(id);
  }, [input]);

  const departments = useMemo(() => uniq(jobs.map((j) => j.department)), [jobs]);
  const locations = useMemo(() => uniq(jobs.map((j) => j.location)), [jobs]);

  const filtered = useMemo(() => {
    const q = normalize(query);
    return jobs.filter((j) => {
      if (dept && j.department?.id !== dept) return false;
      if (loc && j.location?.id !== loc) return false;
      if (type && j.employmentType !== type) return false;
      if (q && !normalize(`${j.title} ${j.department?.name ?? ''} ${j.location?.name ?? ''}`).includes(q)) return false;
      return true;
    });
  }, [jobs, query, dept, loc, type]);

  const select = (j: JobSummary | null) => {
    setSelected(j);
    const url = new URL(window.location.href);
    if (j) url.searchParams.set('job', j.slug);
    else url.searchParams.delete('job');
    window.history.replaceState(null, '', url.toString());
  };

  const reset = () => {
    setInput('');
    setQuery('');
    setDept('');
    setType('');
    setLoc('');
  };

  return (
    <section id="jobs" className="wrap py-12 sm:py-20" aria-labelledby="jobs-title">
      <h2 id="jobs-title" className="h-section">{t('Vị trí đang mở', 'Open positions')}</h2>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="search">
        <div>
          <label className="label" htmlFor="job-q">{t('Tìm kiếm', 'Search')}</label>
          <input id="job-q" type="search" className="field" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('Tên vị trí, phòng ban…', 'Role, department…')} />
        </div>
        <Select id="f-dept" label={t('Phòng ban', 'Department')} all={t('Tất cả phòng ban', 'All departments')} value={dept} onChange={setDept} options={departments.map((d) => ({ value: d.id, label: d.name }))} />
        <Select id="f-type" label={t('Hình thức', 'Work type')} all={t('Tất cả hình thức', 'All types')} value={type} onChange={setType} options={(Object.keys(EMPLOYMENT_LABEL) as EmploymentType[]).map((k) => ({ value: k, label: EMPLOYMENT_LABEL[k][lang] }))} />
        <Select id="f-loc" label={t('Địa điểm', 'Location')} all={t('Tất cả địa điểm', 'All locations')} value={loc} onChange={setLoc} options={locations.map((d) => ({ value: d.id, label: d.name }))} />
      </div>

      <p className="mt-6 text-muted tabular-nums" role="status" aria-live="polite">
        {loading ? t('Đang tải…', 'Loading…') : error ? '' : t(`${filtered.length} vị trí phù hợp`, `${filtered.length} matching roles`)}
      </p>

      {loading && (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-[180px] animate-pulse rounded-card bg-lavender" />
          ))}
        </ul>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-card border border-danger p-6">
          <p className="font-semibold text-danger">{error}</p>
          <button type="button" className="btn-outline mt-4" onClick={() => void load()}>{t('Thử lại', 'Retry')}</button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-4 rounded-card bg-lavender p-8">
          <p className="max-w-[60ch] font-medium">
            {t('Chưa có vị trí khớp bộ lọc. Nộp CV mở để chúng tôi liên hệ khi có việc phù hợp.', 'No roles match your filters. Send an open CV and we will contact you when something fits.')}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="btn-primary" onClick={() => openApply()}>{t('Nộp CV mở', 'Send open CV')}</button>
            <button type="button" className="btn-outline" onClick={reset}>{t('Xóa bộ lọc', 'Clear filters')}</button>
          </div>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((j) => (
            <li key={j.id} className="flex flex-col rounded-card bg-lavender p-6">
              <p className="text-sm font-semibold text-muted">{j.department?.name}</p>
              <h3 className="mt-1 text-xl font-semibold leading-snug">{j.title}</h3>
              <p className="mt-2 text-muted">
                {[j.location?.name, EMPLOYMENT_LABEL[j.employmentType]?.[lang]].filter(Boolean).join(' · ')}
              </p>
              <button type="button" onClick={() => select(j)} className="mt-6 inline-flex min-h-[44px] items-center self-start font-semibold text-indigo underline underline-offset-4" aria-label={`${t('Xem chi tiết', 'View details')}: ${j.title}`}>
                {t('Xem chi tiết', 'View details')} →
              </button>
            </li>
          ))}
        </ul>
      )}

      <JobDrawer job={selected} onClose={() => select(null)} />
    </section>
  );
}

function uniq(items: (({ id: string; name: string }) | null | undefined)[]): { id: string; name: string }[] {
  const map = new Map<string, { id: string; name: string }>();
  for (const i of items) if (i) map.set(i.id, i);
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

function Select({ id, label, all, value, onChange, options }: { id: string; label: string; all: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
