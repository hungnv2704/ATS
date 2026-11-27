'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  blur,
  scale,
  spring,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { useApp } from '@/lib/app-context';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** 'center' = dialog, 'drawer' = right side panel (full-screen on mobile). */
  variant?: 'center' | 'drawer';
  labelledBy?: string;
  dismissible?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, children, variant = 'center', dismissible = true }: Props) {
  const { t } = useApp();
  const reduce = useShouldReduceMotion();
  const panel = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const overlayIn = useTempoTransition(motionTransition.overlay);
  const overlayOut = useTempoTransition(motionTransition.dismiss);
  const drawerIn = useTempoTransition(motionTransition.drawer);
  const drawerOut = useTempoTransition(motionTransition.drawerOut);
  const dialogSpring = useTempoTransition(spring.dialog);
  const dialogFade = useTempoTransition(motionTransition.dialogFade);
  const dismiss = useTempoTransition(motionTransition.dismiss);
  const fade = useTempoTransition(motionTransition.fade);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current;
      first?.focus();
    }, 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && panel.current) {
        const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (items.length === 0) return;
        const a = items[0];
        const b = items[items.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          b.focus();
        } else if (!e.shiftKey && document.activeElement === b) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      lastFocus.current?.focus?.();
    };
  }, [open, onClose, dismissible]);

  const drawer = variant === 'drawer';

  const panelInitial = drawer
    ? {
        opacity: reduce ? 0 : 1,
        transform: reduce ? 'translateX(0%)' : 'translateX(100%)',
      }
    : {
        opacity: 0,
        filter: blur.surface,
        transform: reduce ? 'scale(1)' : `scale(${scale.dialog})`,
      };

  const panelAnimate = drawer
    ? {
        opacity: 1,
        transform: 'translateX(0%)',
        transition: reduce ? fade : drawerIn,
      }
    : {
        opacity: 1,
        filter: 'blur(0px)',
        transform: 'scale(1)',
        transition: { ...dialogSpring, opacity: dialogFade },
        transitionEnd: { filter: 'none' },
      };

  const panelExit = drawer
    ? {
        opacity: reduce ? 0 : 1,
        transform: reduce ? 'translateX(0%)' : 'translateX(100%)',
        transition: reduce ? dismiss : drawerOut,
      }
    : {
        opacity: 0,
        filter: blur.surface,
        transform: reduce ? 'scale(1)' : `scale(${scale.dialog})`,
        transition: dismiss,
      };

  return (
    <AnimatePresence>
      {open && (
        <div
          key="modal-root"
          className={`fixed inset-0 z-[70] flex ${drawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-6'}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: overlayIn }}
            exit={{ opacity: 0, transition: drawer ? drawerOut : overlayOut }}
            className="absolute inset-0 bg-ink/60"
            onClick={dismissible ? onClose : undefined}
            aria-hidden="true"
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            className={
              drawer
                ? 'relative h-full w-full overflow-y-auto bg-white sm:max-w-[560px] sm:border-l sm:border-line'
                : 'relative max-h-[100dvh] w-full overflow-y-auto rounded-t-float bg-white sm:max-w-[640px] sm:rounded-float sm:border sm:border-line'
            }
          >
            {children}
            {dismissible && (
              <button
                type="button"
                onClick={onClose}
                aria-label={t('Đóng', 'Close')}
                className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-lavender"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 4l12 12M16 4L4 16" />
                </svg>
              </button>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
