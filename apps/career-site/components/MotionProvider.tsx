'use client';

import type { ReactNode } from 'react';
import { AnimateUIProvider } from '@animate-ui/react/provider';
import { ReducedMotionConfig } from '@animate-ui/react/utils/motion';

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <AnimateUIProvider>
      <ReducedMotionConfig>{children}</ReducedMotionConfig>
    </AnimateUIProvider>
  );
}
