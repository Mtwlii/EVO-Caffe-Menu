import { rpc } from '@/shared/lib/supabase';
export interface StaffUser { username: string; active: boolean; created_at: string }
export const USERNAME_RE = /^[a-z0-9._-]{3,20}$/;
export const listStaff = () => rpc<StaffUser[]>('staff_list');
export const createStaff = (u: string, p: string) => rpc('staff_create', { p_username: u, p_password: p });
export const resetStaffPassword = (u: string, p: string) => rpc('staff_reset_password', { p_username: u, p_password: p });
export const setStaffActive = (u: string, a: boolean) => rpc('staff_set_active', { p_username: u, p_active: a });
export const deleteStaff = (u: string) => rpc('staff_delete', { p_username: u });
