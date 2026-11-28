'use client';
import { createContext, useContext } from 'react';
import type { Role } from '@/features/auth';
import type { AppConfig } from '@/features/settings';

export interface AdminCtx { role: Role; cfg: AppConfig; toast: (t: string, bad?: boolean) => void; can: (perm: string) => boolean; typeLabel: (id: string) => string; tierLabel: (c: number) => string; tierLabelV: (c: number) => string; typeIds: string[] }
export const AdminContext = createContext<AdminCtx | null>(null);
export const useAdmin = () => { const c = useContext(AdminContext); if (!c) throw new Error('AdminContext missing'); return c; };
