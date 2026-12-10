import type { User } from '@supabase/supabase-js';

/**
 * The portfolio admin is exactly one Supabase user (ADMIN_USER_ID). Buyers of the 2027 Playbook
 * share the same Supabase Auth project, so "is logged in" must never be treated as "is admin".
 * Fails closed: if ADMIN_USER_ID is unset, nobody is admin.
 */
export function isAdmin<T extends Pick<User, 'id'>>(user: T | null | undefined): user is T {
  const adminId = process.env.ADMIN_USER_ID;
  return !!user && !!adminId && user.id === adminId;
}
