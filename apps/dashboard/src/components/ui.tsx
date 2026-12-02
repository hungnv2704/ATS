import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronDown, Copy, Inbox, Loader2, RefreshCw, Search, X } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  scale,
  spring,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { errMsg } from '@/lib/api';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('h-4 w-4 animate-spin', className)} aria-label="Đang tải" />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton', className)} />;
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
          {Array.from({ length: cols }).map((__, j) => (
            <Skeleton key={j} className="h-5" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <Inbox className="h-8 w-8 text-mute" />
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-sm text-xs text-mute">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="m-4 alert-box flex items-start gap-3" role="alert">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
      <div className="flex-1">
        <p className="font-medium">Không tải được dữ liệu</p>
        <p className="mt-0.5 text-xs text-mute">{errMsg(error)}</p>
      </div>
      {onRetry && (
        <button className="btn-ghost btn-sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Thử lại
        </button>
      )}
    </div>
  );
}

/** Renders loading / error / empty / data states for a react-query result. */
export function Async<T>({
  q,
  skeleton,
  isEmpty,
  empty,
  children,
}: {
  q: UseQueryResult<T>;
  skeleton?: ReactNode;
  isEmpty?: (d: T) => boolean;
  empty?: ReactNode;
  children: (d: T) => ReactNode;
}) {
  if (q.isLoading) return <>{skeleton ?? <TableSkeleton />}</>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (q.data === undefined) return null;
  if (isEmpty?.(q.data)) return <>{empty ?? <EmptyState title="Chưa có dữ liệu" />}</>;
  return <>{children(q.data)}</>;
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', className ?? 'bg-hover text-mute')}>{children}</span>;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEscape(open, onClose);
  const reduce = useShouldReduceMotion();
  const overlayTransition = useTempoTransition(motionTransition.overlay);
  const dialogEnter = useTempoTransition(spring.dialog);
  const dialogExit = useTempoTransition(motionTransition.dismiss);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: dialogExit }}
          transition={overlayTransition}
          className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/60 p-4 pt-[8vh]"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: scale.menu, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0, transition: dialogExit } : { opacity: 0, scale: 0.96, y: 4, transition: dialogExit }}
            transition={dialogEnter}
            className={cx('card w-full', width)}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-base font-semibold">{title}</h2>
              <button className="rounded p-1 text-mute hover:bg-hover hover:text-ink" onClick={onClose} aria-label="Đóng">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[68vh] overflow-y-auto p-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  width = 'max-w-xl',
  side = 'right',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  width?: string;
  side?: 'right' | 'left';
}) {
  useEscape(open, onClose);
  const reduce = useShouldReduceMotion();
  const overlayTransition = useTempoTransition(motionTransition.overlay);
  const drawerEnter = useTempoTransition(motionTransition.drawer);
  const drawerExit = useTempoTransition(motionTransition.dismiss);
  const offX = side === 'right' ? '100%' : '-100%';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: drawerExit }}
          transition={overlayTransition}
          className="fixed inset-0 z-[60] bg-black/50"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.aside
            initial={reduce ? { opacity: 0 } : { x: offX }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0, transition: drawerExit } : { x: offX, transition: drawerExit }}
            transition={drawerEnter}
            className={cx('absolute top-0 flex h-full w-full flex-col border-line bg-card', width, side === 'right' ? 'right-0 border-l' : 'left-0 border-r')}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-base font-semibold">{title}</h2>
              <button className="rounded p-1 text-mute hover:bg-hover hover:text-ink" onClick={onClose} aria-label="Đóng">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function useEscape(open: boolean, onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && ref.current();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);
}

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-mute">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const id = useId();
  const selectionSpring = useTempoTransition(spring.selection);
  return (
    <div className="no-print mb-5 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map((t) => {
        const active = value === t.id;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cx(
              'relative whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors',
              active ? 'text-accent' : 'text-mute hover:text-ink',
            )}
          >
            {t.label}
            {active && (
              <motion.span
                layoutId={`tab-indicator-${id}`}
                transition={selectionSpring}
                className="absolute inset-x-0 bottom-0 h-0.5 bg-accent"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Kpi({ label, value, unit, sub, tone }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: 'up' | 'down' }) {
  return (
    <div className="card p-6">
      <p className="text-sm text-mute">{label}</p>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="num text-5xl font-semibold leading-none">{value}</span>
        {unit && <span className="text-base text-mute">{unit}</span>}
      </p>
      {sub && <p className={cx('mt-3 text-sm text-mute', tone === 'up' && '[&_b]:text-lime', tone === 'down' && '[&_b]:text-lime')}>{sub}</p>}
    </div>
  );
}

export function ScoreBadge({ score }: { score?: number | null }) {
  if (score === null || score === undefined) return <Badge className="bg-hover text-mute">Điểm AI: Đang chờ…</Badge>;
  const tone = score >= 80 ? 'bg-lime/15 text-lime' : score >= 60 ? 'bg-accent/15 text-accent' : 'bg-warn-bg text-warn';
  return <span className={cx('num inline-flex rounded-md px-1.5 py-0.5 text-xs font-semibold', tone)}>{Math.round(score)}</span>;
}

export function ProgressBar({ pct, className }: { pct: number; className?: string }) {
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-hover', className)}>
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** Modal that demands a non-empty reason (rejection, revision, unlock…). */
export function ReasonModal({
  open,
  title,
  label = 'Lý do',
  confirmLabel = 'Xác nhận',
  danger,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  label?: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (open) {
      setTouched(false);
      if (ref.current) ref.current.value = '';
    }
  }, [open, setTouched]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button
            className={danger ? 'btn-danger' : 'btn-primary'}
            disabled={busy}
            onClick={() => {
              const v = ref.current?.value.trim() ?? '';
              if (!v) return setTouched(true);
              onConfirm(v);
            }}
          >
            {busy && <Spinner />} {confirmLabel}
          </button>
        </>
      }
    >
      <Field label={`${label} (bắt buộc)`} error={touched ? 'Vui lòng nhập lý do' : undefined}>
        <textarea ref={ref} rows={4} className={cx('input', touched && 'border-danger')} placeholder="Nhập nội dung…" />
      </Field>
      {error && <p className="alert-box mt-3">{error}</p>}
    </Modal>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  disabled?: boolean;
}

/** Combobox that supports both typing to search and scrolling to browse. */
export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Chọn mục…',
  searchPlaceholder = 'Gõ tên, email hoặc vị trí để tìm…',
  emptyText = 'Không tìm thấy kết quả phù hợp',
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => `${o.label} ${o.sublabel ?? ''} ${o.badge ?? ''}`.toLowerCase().includes(q))
    : options;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="input flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={open}
      >
        <span className={cx('truncate', !selected && 'text-mute')}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-mute" />
      </button>

      {open && (
        <div className="card absolute left-0 right-0 z-50 mt-1 overflow-hidden shadow-lg">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-mute" />
            <input
              autoFocus
              className="w-full bg-transparent text-xs outline-none placeholder:text-mute"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="text-mute hover:text-ink" onClick={() => setQuery('')} aria-label="Xóa từ khóa">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-mute">{emptyText}</p>
            ) : (
              filtered.map((o) => {
                const isSelected = o.value === value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    disabled={o.disabled}
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={cx(
                      'flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                      o.disabled
                        ? 'cursor-not-allowed opacity-50'
                        : isSelected
                          ? 'bg-accent/15 text-accent'
                          : 'hover:bg-hover',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{o.label}</p>
                      {o.sublabel && <p className="truncate text-[11px] text-mute">{o.sublabel}</p>}
                    </div>
                    {o.badge && <Badge className="shrink-0 bg-hover text-mute">{o.badge}</Badge>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** 1-click clipboard copy button with instant feedback. */
export function CopyButton({
  text,
  label = 'Sao chép',
  copiedLabel = 'Đã sao chép',
  className,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={cx('btn-ghost btn-sm', className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          // fallback if clipboard API blocked
        }
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-lime" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? copiedLabel : label}
    </button>
  );
}

/** Confirmation modal for guarded destructive delete actions. */
export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn-danger" disabled={busy} onClick={onConfirm}>
            {busy && <Spinner />} {confirmLabel}
          </button>
        </>
      }
    >
      <div className="space-y-2 text-sm">
        <div className="text-ink">{description}</div>
        <p className="text-xs text-mute">Hành động này không thể hoàn tác và sẽ được ghi nhận vào nhật ký hệ thống.</p>
      </div>
    </Modal>
  );
}
