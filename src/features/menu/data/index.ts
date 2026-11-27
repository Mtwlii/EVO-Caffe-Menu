import type { MenuSection } from '../types';
import raw from './menu.json';
// Static fallback copied from the live index.html (170 items). Later milestones read menu_items from Supabase like live.
export const MENU = raw as MenuSection[];
