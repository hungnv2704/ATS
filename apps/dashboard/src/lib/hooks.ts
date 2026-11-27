import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { MasterItem } from './types';

export type MasterKind = 'departments' | 'locations' | 'levels' | 'sources' | 'rejection-reasons';

/** Master data lists (departments, locations, …). Cached 5 minutes. */
export function useMaster(kind: MasterKind) {
  return useQuery({
    queryKey: ['master', kind],
    queryFn: () => api.list<MasterItem>(`/master/${kind}`),
    staleTime: 5 * 60_000,
  });
}

export interface UserLite {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive?: boolean;
  departmentId?: string | null;
}

export function useUsers(role?: string) {
  return useQuery({
    queryKey: ['users', role ?? 'all'],
    queryFn: () => api.list<UserLite>('/users', { role }),
    staleTime: 60_000,
  });
}
